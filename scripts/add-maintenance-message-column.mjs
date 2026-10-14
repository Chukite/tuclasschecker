const endpoint = process.env.APPWRITE_ENDPOINT?.replace(/\/$/, "");
const projectId = process.env.APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.APPWRITE_DATABASE_ID;
const tableId = process.env.APPWRITE_SITE_SETTINGS_TABLE_ID || "site_settings";

if (!endpoint || !projectId || !apiKey || !databaseId) {
  throw new Error("APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY, and APPWRITE_DATABASE_ID are required.");
}

const tablePath = `/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(tableId)}`;
const columnPath = `${tablePath}/columns/message`;
const headers = {
  "Content-Type": "application/json",
  "X-Appwrite-Project": projectId,
  "X-Appwrite-Key": apiKey,
};

async function request(path, init) {
  const response = await fetch(`${endpoint}${path}`, { ...init, headers: { ...headers, ...init?.headers } });
  if (response.status === 404) return { status: 404 };
  if (!response.ok) throw new Error(`Appwrite schema request failed (${response.status}).`);
  return { status: response.status, data: await response.json() };
}

let column = await request(columnPath);
if (column.status === 404) {
  await request(`${tablePath}/columns/varchar`, {
    method: "POST",
    body: JSON.stringify({ key: "message", size: 500, required: false, array: false, encrypt: false }),
  });
  console.log("Created site_settings.message column.");
}

for (let attempt = 0; attempt < 40; attempt += 1) {
  column = await request(columnPath);
  if (column.status !== 404 && column.data.status === "available") {
    if (column.data.size < 500) throw new Error("The existing message column is shorter than 500 characters.");
    console.log("site_settings.message is available.");
    process.exit(0);
  }
  if (column.data?.status === "failed") throw new Error("The message column failed to initialize.");
  await new Promise((resolve) => setTimeout(resolve, 750));
}

throw new Error("The message column did not become available in time.");
