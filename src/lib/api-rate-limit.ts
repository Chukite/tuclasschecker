import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { AppwriteServerError, appwriteQuery, appwriteServerFetch, getAppwriteServerConfig, tableRowsPath } from "./appwrite-server";
import { RequestSecurityError } from "./request-security";

const localWindows = new Map<string, { count: number; expiresAt: number }>();
const MAX_LOCAL_KEYS = 10_000;
let nextCleanupAt = 0;
const knownCounters = new Map<string, number>();
const blockedCounters = new Map<string, number>();

async function cleanupExpiredCounters(now: number) {
  if (now < nextCleanupAt) return;
  nextCleanupAt = now + 10_000;
  try {
    await appwriteServerFetch(tableRowsPath(getAppwriteServerConfig().securityTableId), {
      method: "DELETE", body: { queries: [
        appwriteQuery("equal", "kind", ["rate"]),
        appwriteQuery("lessThan", "expires_at", [new Date(now - 120_000).toISOString()]),
        appwriteQuery("limit", undefined, [5_000]),
      ] },
    });
  } catch { /* Counter decisions still fail closed; cleanup cannot grant extra attempts. */ }
}

/** Only use a platform-owned header or a proxy authenticated with a server secret. */
export function trustedClientAddress(request: Request) {
  let value: string | null = null;
  if (process.env.VERCEL === "1") {
    value = request.headers.get("x-vercel-forwarded-for");
  } else {
    const secret = process.env.TRUSTED_PROXY_SECRET;
    const presented = request.headers.get("x-tucc-proxy-secret") || "";
    const header = process.env.TRUSTED_CLIENT_IP_HEADER?.toLowerCase();
    if (secret && secret.length >= 32 && header && ["cf-connecting-ip", "x-forwarded-for"].includes(header)) {
      const expected = Buffer.from(secret);
      const actual = Buffer.from(presented);
      if (actual.length === expected.length && timingSafeEqual(actual, expected)) value = request.headers.get(header);
    }
  }
  const address = value?.split(",", 1)[0].trim() || "";
  return isIP(address) ? address : "unknown";
}

export function rateLimitIdentifier(value: string) {
  const secret = process.env.RATE_LIMIT_SECRET || process.env.FEEDBACK_RATE_LIMIT_SECRET || process.env.APPWRITE_API_KEY;
  if (!secret && process.env.NODE_ENV === "production") throw new RequestSecurityError(503);
  return createHmac("sha256", secret || "development-only").update(value).digest("hex");
}

/** Atomic counters are shared by every deployed instance; failures never fall back locally. */
export async function consumeSharedRateLimit(namespace: string, identifier: string, maximum: number, windowMs: number, now = Date.now()) {
  const window = Math.floor(now / windowMs);
  const expiresAt = (window + 1) * windowMs;
  const rowId = rateLimitIdentifier(`${namespace}:${identifier}:${window}`).slice(0, 36);
  if ((blockedCounters.get(rowId) || 0) > now) return false;
  for (const cache of [knownCounters, blockedCounters]) {
    for (const [id, expires] of cache) if (expires <= now) cache.delete(id);
  }
  await cleanupExpiredCounters(now);
  const path = tableRowsPath(getAppwriteServerConfig().securityTableId, rowId);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!knownCounters.has(rowId)) {
      try {
        await appwriteServerFetch(tableRowsPath(getAppwriteServerConfig().securityTableId), {
          method: "POST", body: { rowId, permissions: [], data: {
            kind: "rate", payload: "", revision: 0, count: 1, expires_at: new Date(expiresAt).toISOString(),
          } },
        });
        if (knownCounters.size < MAX_LOCAL_KEYS) knownCounters.set(rowId, expiresAt);
        return true;
      } catch (error) {
        if (!(error instanceof AppwriteServerError) || error.status !== 409) throw new RequestSecurityError(503);
        if (knownCounters.size < MAX_LOCAL_KEYS) knownCounters.set(rowId, expiresAt);
      }
    }
    try {
      await appwriteServerFetch(`${path}/count/increment`, { method: "PATCH", body: { value: 1, max: maximum } });
      return true;
    } catch (error) {
      if (!(error instanceof AppwriteServerError)) throw new RequestSecurityError(503);
      if (["column_limit_exceeded", "attribute_limit_exceeded"].includes(error.type)) {
        if (blockedCounters.size < MAX_LOCAL_KEYS) blockedCounters.set(rowId, expiresAt);
        return false;
      }
      if (error.status !== 404) throw new RequestSecurityError(503);
      knownCounters.delete(rowId);
    }
  }
  throw new RequestSecurityError(503);
}

export async function consumeRateLimit(namespace: string, identifier: string, maximum: number, windowMs: number, now = Date.now()) {
  if (process.env.NODE_ENV === "production") return consumeSharedRateLimit(namespace, identifier, maximum, windowMs, now);
  const key = `${namespace}:${identifier}`;
  for (const [key, value] of localWindows) if (value.expiresAt <= now) localWindows.delete(key);
  const current = localWindows.get(key);
  if (!current && localWindows.size >= MAX_LOCAL_KEYS) return false;
  if (current && current.count >= maximum) return false;
  localWindows.set(key, { count: (current?.count || 0) + 1, expiresAt: current?.expiresAt || now + windowMs });
  return true;
}

export async function enforceRequestRateLimit(request: Request, namespace: string, maximum = 120, globalMaximum = 3_000) {
  if (!await consumeRateLimit(`${namespace}:global`, "all", globalMaximum, 60_000)
    || !await consumeRateLimit(namespace, rateLimitIdentifier(trustedClientAddress(request)), maximum, 60_000)) {
    throw new RequestSecurityError(429);
  }
}

export function resetApiRateLimitsForTests() {
  if (process.env.NODE_ENV === "test") { localWindows.clear(); knownCounters.clear(); blockedCounters.clear(); nextCleanupAt = 0; }
}
