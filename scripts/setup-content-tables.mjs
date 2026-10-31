import { readFileSync } from "node:fs";

function loadLocalEnvironment() {
  try {
    const contents = readFileSync(".env.local", "utf8");
    for (const line of contents.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const separator = trimmed.indexOf("=");
      if (separator < 1) continue;
      const key = trimmed.slice(0, separator).trim();
      let value = trimmed.slice(separator + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // Hosting environments normally provide variables directly.
  }
}

loadLocalEnvironment();

const endpoint = process.env.APPWRITE_ENDPOINT?.replace(/\/$/, "");
const projectId = process.env.APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.APPWRITE_DATABASE_ID;

if (!endpoint || !projectId || !apiKey || !databaseId) {
  throw new Error("APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY, and APPWRITE_DATABASE_ID are required.");
}

const headers = {
  "Content-Type": "application/json",
  "X-Appwrite-Project": projectId,
  "X-Appwrite-Key": apiKey,
};

async function request(path, init = {}, allowed = []) {
  const response = await fetch(`${endpoint}${path}`, {
    ...init,
    headers: { ...headers, ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!response.ok && !allowed.includes(response.status)) {
    let message = "Appwrite request failed";
    try { message = (await response.json()).message || message; } catch {}
    throw new Error(`${response.status}: ${message}`);
  }
  if (response.status === 204) return { status: response.status, data: null };
  return { status: response.status, data: await response.json().catch(() => null) };
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForResource(path, label) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const { data } = await request(path);
    if (!data?.status || data.status === "available") return;
    if (data.status === "failed") throw new Error(`${label} failed: ${data.error || "unknown schema error"}`);
    await sleep(750);
  }
  throw new Error(`${label} did not become available in time.`);
}

const tables = [
  {
    id: process.env.APPWRITE_NOTIFICATIONS_TABLE_ID || "site_notifications",
    name: "Site notifications",
    columns: [
      ["varchar", { key: "title_th", size: 160, required: true, array: false, encrypt: false }],
      ["varchar", { key: "title_en", size: 160, required: false, array: false, encrypt: false }],
      ["longtext", { key: "body_th", required: true, array: false, encrypt: false }],
      ["longtext", { key: "body_en", required: false, array: false, encrypt: false }],
      ["enum", { key: "severity", elements: ["info", "success", "warning", "critical"], required: true, array: false }],
      ["enum", { key: "placement", elements: ["banner", "notification-center"], required: true, array: false }],
      ["boolean", { key: "show_in_banner", required: false, array: false }],
      ["boolean", { key: "show_in_notification_center", required: false, array: false }],
      ["boolean", { key: "is_published", required: true, array: false }],
      ["boolean", { key: "is_dismissible", required: true, array: false }],
      ["datetime", { key: "starts_at", required: false, array: false }],
      ["datetime", { key: "ends_at", required: false, array: false }],
      ["varchar", { key: "created_by", size: 36, required: true, array: false, encrypt: false }],
      ["varchar", { key: "updated_by", size: 36, required: true, array: false, encrypt: false }],
    ],
    indexes: [
      { key: "published_lookup", type: "key", columns: ["is_published"] },
    ],
  },
  {
    id: process.env.APPWRITE_DONOR_SHOUTOUTS_TABLE_ID || "donor_shoutouts",
    name: "Donor shout-outs",
    columns: [
      ["varchar", { key: "display_name", size: 100, required: true, array: false, encrypt: false }],
      ["longtext", { key: "message", required: false, array: false, encrypt: false }],
      ["varchar", { key: "donation_label", size: 100, required: false, array: false, encrypt: false }],
      ["float", { key: "donation_amount", required: false, min: 0, max: 10_000_000, array: false }],
      ["datetime", { key: "donated_at", required: false, array: false }],
      ["boolean", { key: "is_anonymous", required: true, array: false }],
      ["boolean", { key: "is_published", required: true, array: false }],
      ["integer", { key: "display_order", required: true, min: -10_000, max: 10_000, array: false }],
      ["varchar", { key: "created_by", size: 36, required: true, array: false, encrypt: false }],
      ["varchar", { key: "updated_by", size: 36, required: true, array: false, encrypt: false }],
    ],
    indexes: [
      { key: "published_lookup", type: "key", columns: ["is_published"] },
    ],
  },
  {
    id: process.env.APPWRITE_SITE_SETTINGS_TABLE_ID || "site_settings",
    name: "Site settings",
    columns: [
      ["boolean", { key: "enabled", required: true, array: false }],
      ["varchar", { key: "message", size: 500, required: false, array: false, encrypt: false }],
      ["varchar", { key: "created_by", size: 36, required: true, array: false, encrypt: false }],
      ["varchar", { key: "updated_by", size: 36, required: true, array: false, encrypt: false }],
    ],
    indexes: [],
  },
];

for (const table of tables) {
  const tablePath = `/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(table.id)}`;
  const current = await request(tablePath, {}, [404]);
  if (current.status === 404) {
    await request(`/tablesdb/${encodeURIComponent(databaseId)}/tables`, {
      method: "POST",
      body: { tableId: table.id, name: table.name, permissions: [], rowSecurity: true, enabled: true },
    });
    console.log(`Created table ${table.id}.`);
  } else {
    await request(tablePath, {
      method: "PUT",
      body: { name: table.name, permissions: [], rowSecurity: true, enabled: true },
    });
    console.log(`Verified table ${table.id}.`);
  }

  for (const [type, definition] of table.columns) {
    const columnPath = `${tablePath}/columns/${encodeURIComponent(definition.key)}`;
    const existing = await request(columnPath, {}, [404]);
    if (existing.status === 404) {
      await request(`${tablePath}/columns/${type}`, { method: "POST", body: definition });
      console.log(`Created ${table.id}.${definition.key}.`);
    }
    await waitForResource(columnPath, `${table.id}.${definition.key}`);
  }

  for (const index of table.indexes) {
    const indexPath = `${tablePath}/indexes/${encodeURIComponent(index.key)}`;
    const existingIndex = await request(indexPath, {}, [404]);
    if (existingIndex.status === 404) {
      await request(`${tablePath}/indexes`, {
        method: "POST",
        body: index,
      });
      console.log(`Created ${table.id}.${index.key} index.`);
    }
    await waitForResource(indexPath, `${table.id}.${index.key}`);
  }
}

console.log("Appwrite content and site-settings tables are ready with row security and no client permissions.");
