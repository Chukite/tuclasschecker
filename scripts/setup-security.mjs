import { createRequire } from "node:module";

const require = createRequire(import.meta.resolve("next"));
require("@next/env").loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", { info() {}, error() {} });
const apply = process.argv.includes("--apply");
const prepare = process.argv.includes("--prepare");
if (apply && prepare) throw new Error("Choose either --prepare or --apply.");
const endpoint = process.env.APPWRITE_ENDPOINT?.replace(/\/$/, "");
const project = process.env.APPWRITE_PROJECT_ID;
const key = process.env.APPWRITE_API_KEY;
const database = process.env.APPWRITE_DATABASE_ID;
const scheduleId = process.env.APPWRITE_SCHEDULE_TABLE_ID || process.env.NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID || "user_schedules";
const securityId = process.env.APPWRITE_SECURITY_TABLE_ID || "security_state";
if (!endpoint || !project || !key || !database) throw new Error("The Appwrite server environment is incomplete.");
const reservedTables = [scheduleId, process.env.APPWRITE_TABLE_ID || "class_sections", process.env.APPWRITE_NOTIFICATIONS_TABLE_ID || "site_notifications",
  process.env.APPWRITE_DONOR_SHOUTOUTS_TABLE_ID || "donor_shoutouts", process.env.APPWRITE_SITE_SETTINGS_TABLE_ID || "site_settings"];
if (reservedTables.includes(securityId)) throw new Error("Security state must use its own table, separate from course, schedule and content data.");
const base = `/tablesdb/${encodeURIComponent(database)}/tables`;
const schedulePath = `${base}/${encodeURIComponent(scheduleId)}`;
const securityPath = `${base}/${encodeURIComponent(securityId)}`;

async function request(path, method = "GET", body, allowed = []) {
  const response = await fetch(`${endpoint}${path}`, {
    method, signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/json", "X-Appwrite-Project": project, "X-Appwrite-Key": key },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok && !allowed.includes(response.status)) throw new Error(`Appwrite security setup failed (${response.status}). Check the key scopes and schema.`);
  return { status: response.status, value: response.status === 204 ? null : await response.json() };
}
async function waitAvailable(path) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const { value } = await request(path);
    if (value.status === "available") return;
    if (value.status === "failed") throw new Error("Security schema creation failed.");
    await new Promise((resolve) => setTimeout(resolve, 750));
  }
  throw new Error("Security schema is still preparing. Rerun this command after it is available.");
}

const existingSchedule = await request(schedulePath, "GET", undefined, [404]);
const existingSecurity = await request(securityPath, "GET", undefined, [404]);
if (prepare && existingSchedule.status === 404) throw new Error("Prepare mode requires an existing schedule table. Use --apply for a new environment.");
if (prepare && existingSecurity.status !== 404 && (existingSecurity.value.rowSecurity !== false
  || !Array.isArray(existingSecurity.value.$permissions) || existingSecurity.value.$permissions.length !== 0 || existingSecurity.value.enabled !== true)) {
  throw new Error("The existing security table is not private and enabled. Review its configuration before applying the migration.");
}
console.log(`Security setup mode: ${apply ? "APPLY" : prepare ? "PREPARE" : "DRY RUN (no changes)"}.`);
console.log(prepare
  ? "Shared security storage will be prepared. Existing schedule permissions and saved rows are preserved."
  : "The full migration disables browser database access; authenticated server APIs own all schedule access.");
console.log(`Security coordination table: ${existingSecurity.status === 404 ? "will be created" : "will be verified"}; 250 fixed realtime slots.`);
if (!apply && !prepare) {
  console.log("Review docs/security.md. Use --prepare for the shared Vercel development rollout or --apply for the coordinated production cutover.");
  process.exit(0);
}

if (existingSecurity.status === 404) await request(base, "POST", { tableId: securityId, name: "Security state", permissions: [], rowSecurity: false, enabled: true });
else if (apply) await request(securityPath, "PUT", { name: existingSecurity.value.name, permissions: [], rowSecurity: false, enabled: true });

const definitions = [
  ["enum", { key: "kind", elements: ["rate", "realtime-user", "realtime-slot"], required: true, array: false }],
  ["varchar", { key: "payload", size: 4_096, required: true, array: false, encrypt: false }],
  ["integer", { key: "count", required: true, array: false, min: 0, max: 2_147_483_647 }],
  ["integer", { key: "revision", required: true, array: false, min: 0, max: 2_147_483_647 }],
  ["datetime", { key: "expires_at", required: true, array: false }],
];
for (const [type, definition] of definitions) {
  const path = `${securityPath}/columns/${definition.key}`;
  if ((await request(path, "GET", undefined, [404])).status === 404) await request(`${securityPath}/columns/${type}`, "POST", definition);
  await waitAvailable(path);
  console.log(`Verified security column ${definition.key}.`);
}
const indexPath = `${securityPath}/indexes/kind_expiry`;
if ((await request(indexPath, "GET", undefined, [404])).status === 404) {
  await request(`${securityPath}/indexes`, "POST", { key: "kind_expiry", type: "key", columns: ["kind", "expires_at"], orders: ["ASC", "ASC"] });
}
await waitAvailable(indexPath);

for (let offset = 0; offset < 250; offset += 10) {
  const results = await Promise.allSettled(Array.from({ length: Math.min(10, 250 - offset) }, async (_, index) => {
    const rowId = `rt_slot_${String(offset + index).padStart(3, "0")}`;
    const existing = await request(`${securityPath}/rows/${rowId}`, "GET", undefined, [404]);
    if (existing.status === 404) await request(`${securityPath}/rows`, "POST", { rowId, permissions: [], data: {
      kind: "realtime-slot", payload: JSON.stringify({ userId: "" }), revision: 0, count: 0, expires_at: "1970-01-01T00:00:00.000Z",
    } }, [409]);
    else if (existing.value.kind !== "realtime-slot") throw new Error("A reserved realtime slot contains unexpected data.");
  }));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
  if ((offset + 10) % 50 === 0) console.log(`Verified ${offset + 10}/250 realtime slots.`);
}

if (existingSchedule.status === 404) {
  await request(base, "POST", { tableId: scheduleId, name: "User schedules", permissions: [], rowSecurity: false, enabled: true });
  for (const [type, definition] of [
    ["longtext", { key: "schedule", required: true, array: false, encrypt: true }],
    ["integer", { key: "active_plan_year", required: true, array: false, min: 1, max: 20 }],
    ["integer", { key: "active_plan_term", required: true, array: false, min: 1, max: 3 }],
    ["varchar", { key: "language", size: 2, required: true, array: false, encrypt: false }],
  ]) {
    await request(`${schedulePath}/columns/${type}`, "POST", definition);
    await waitAvailable(`${schedulePath}/columns/${definition.key}`);
  }
} else {
  const year = await request(`${schedulePath}/columns/active_plan_year`);
  if (typeof year.value.max === "number" && year.value.max < 20) {
    await request(`${schedulePath}/columns/integer/active_plan_year`, "PATCH", { required: year.value.required, default: null, min: year.value.min ?? 1, max: 20 });
    await waitAvailable(`${schedulePath}/columns/active_plan_year`);
  }
  if (apply) {
    // Disabling row security ignores old per-row grants without rewriting any saved row.
    await request(schedulePath, "PUT", { name: existingSchedule.value.name, permissions: [], rowSecurity: false, enabled: existingSchedule.value.enabled });
  }
}
if (prepare) {
  const schedule = await request(schedulePath);
  if (schedule.value.rowSecurity !== existingSchedule.value.rowSecurity
    || JSON.stringify(schedule.value.$permissions) !== JSON.stringify(existingSchedule.value.$permissions)) {
    throw new Error("Schedule permissions changed during preparation. Review the shared database before continuing.");
  }
  console.log("Security preparation complete. Existing schedule permissions, contents and row timestamps were preserved.");
} else {
  console.log("Security setup complete. Schedule contents and timestamps were not rewritten.");
}
