import "server-only";
import { readLimitedText } from "./request-security";

type AppwriteRequestInit = Omit<RequestInit, "body"> & { body?: unknown };

export class AppwriteServerError extends Error {
  status: number;
  type: string;

  constructor(status: number, message = "Appwrite request failed", type = "") {
    super(message);
    this.name = "AppwriteServerError";
    this.status = status;
    this.type = type;
  }
}

export function getAppwriteServerConfig() {
  const endpoint = process.env.APPWRITE_ENDPOINT;
  const projectId = process.env.APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;
  const databaseId = process.env.APPWRITE_DATABASE_ID;
  if (!endpoint || !projectId || !apiKey || !databaseId) {
    throw new AppwriteServerError(503, "Appwrite server configuration is incomplete");
  }
  return {
    endpoint: endpoint.replace(/\/$/, ""),
    projectId,
    apiKey,
    databaseId,
    notificationsTableId: process.env.APPWRITE_NOTIFICATIONS_TABLE_ID || "site_notifications",
    donorShoutoutsTableId: process.env.APPWRITE_DONOR_SHOUTOUTS_TABLE_ID || "donor_shoutouts",
    siteSettingsTableId: process.env.APPWRITE_SITE_SETTINGS_TABLE_ID || "site_settings",
    scheduleTableId: process.env.APPWRITE_SCHEDULE_TABLE_ID || process.env.NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID || "user_schedules",
    securityTableId: process.env.APPWRITE_SECURITY_TABLE_ID || "security_state",
  };
}

export async function appwriteServerFetch<T>(path: string, init: AppwriteRequestInit = {}): Promise<T> {
  const config = getAppwriteServerConfig();
  const response = await fetch(`${config.endpoint}${path}`, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(8_000),
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    // Mutations and authenticated admin reads stay uncached by default. Public
    // callers can opt into Next's shared data cache without needing a second
    // Appwrite client or bypassing this server-only credential boundary.
    cache: init.cache ?? "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-Appwrite-Project": config.projectId,
      "X-Appwrite-Key": config.apiKey,
      ...init.headers,
    },
  });
  if (!response.ok) {
    let type = "";
    try {
      const error = JSON.parse(await readLimitedText(response.body, 16_384));
      if (typeof error?.type === "string" && /^[a-z0-9_]{1,100}$/.test(error.type)) type = error.type;
    } catch { /* Never expose provider messages. */ }
    throw new AppwriteServerError(response.status, undefined, type);
  }
  if (response.status === 204) return undefined as T;
  return JSON.parse(await readLimitedText(response.body, 4_194_304)) as T;
}

export function appwriteQuery(method: string, attribute?: string, values: unknown[] = []) {
  return JSON.stringify({ method, attribute, values });
}

export function tableRowsPath(tableId: string, rowId?: string) {
  const { databaseId } = getAppwriteServerConfig();
  const base = `/tablesdb/${encodeURIComponent(databaseId)}/tables/${encodeURIComponent(tableId)}/rows`;
  return rowId ? `${base}/${encodeURIComponent(rowId)}` : base;
}
