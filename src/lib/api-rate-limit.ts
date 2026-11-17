import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { RequestSecurityError } from "./request-security";

// Rate limits are process-local on purpose. The previous Appwrite-backed
// counters wrote one or more rows on every limited request, which consumed the
// Free plan's monthly write quota and failed closed (503) once it ran out.
// These in-memory windows cost no database operations; they only cap bursts
// reaching a single server instance.
const localWindows = new Map<string, { count: number; expiresAt: number }>();
const MAX_LOCAL_KEYS = 10_000;
const SWEEP_INTERVAL_MS = 10_000;
let nextSweepAt = 0;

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

/** Fixed-window counter held in this server's memory; never touches Appwrite. */
export async function consumeRateLimit(namespace: string, identifier: string, maximum: number, windowMs: number, now = Date.now()) {
  if (now >= nextSweepAt) {
    for (const [key, value] of localWindows) if (value.expiresAt <= now) localWindows.delete(key);
    nextSweepAt = now + SWEEP_INTERVAL_MS;
  }
  const key = `${namespace}:${identifier}`;
  const current = localWindows.get(key);
  const active = current && current.expiresAt > now ? current : undefined;
  if (!active && localWindows.size >= MAX_LOCAL_KEYS) return false;
  if (active && active.count >= maximum) return false;
  localWindows.set(key, { count: (active?.count || 0) + 1, expiresAt: active?.expiresAt || now + windowMs });
  return true;
}

export async function enforceRequestRateLimit(request: Request, namespace: string, maximum = 120, globalMaximum = 3_000) {
  if (!await consumeRateLimit(`${namespace}:global`, "all", globalMaximum, 60_000)
    || !await consumeRateLimit(namespace, rateLimitIdentifier(trustedClientAddress(request)), maximum, 60_000)) {
    throw new RequestSecurityError(429);
  }
}

export function resetApiRateLimitsForTests() {
  if (process.env.NODE_ENV === "test") { localWindows.clear(); nextSweepAt = 0; }
}
