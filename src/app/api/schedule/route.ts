import { NextResponse } from "next/server";
import { consumeRateLimit, enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { readUserSchedule, writeUserSchedule } from "@/lib/cloud-schedule-store";
import { realtimeLeaseActive } from "@/lib/realtime-sync-store";
import { isRealtimeSyncEnabled } from "@/lib/realtime-sync-flag";
import { readBearerToken, readRequestJson, requireSameOrigin, RequestSecurityError } from "@/lib/request-security";
import { requireVerifiedUser } from "@/lib/user-auth";

const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
function failure(error: unknown) {
  const status = error instanceof RequestSecurityError ? error.status : 503;
  return NextResponse.json({ error: "Cloud sync is temporarily unavailable.", code: status === 503 ? "sync-unavailable" : "invalid-request" }, {
    status, headers: { ...headers, ...(status === 429 ? { "Retry-After": "60" } : {}) },
  });
}

export async function GET(request: Request) {
  try {
    await enforceRequestRateLimit(request, "schedule-read", 180, 6_000);
    const url = new URL(request.url);
    // A deviceId marks a realtime background poll. With realtime sync off,
    // refuse it before any Appwrite call; older open tabs then stop polling.
    if (url.searchParams.has("deviceId") && !isRealtimeSyncEnabled()) throw new RequestSecurityError(403);
    const user = await requireVerifiedUser(readBearerToken(request));
    if (request.headers.get("x-schedule-owner") !== user.$id) throw new RequestSecurityError(403);
    if (!await consumeRateLimit("schedule-read-user", user.$id, 60, 60_000)) throw new RequestSecurityError(429);
    for (const key of url.searchParams.keys()) if (key !== "deviceId") throw new RequestSecurityError(400);
    const deviceId = url.searchParams.get("deviceId");
    if (deviceId !== null && (!/^[a-zA-Z0-9._-]{1,128}$/.test(deviceId) || !await realtimeLeaseActive(user.$id, deviceId))) throw new RequestSecurityError(403);
    return NextResponse.json({ userId: user.$id, schedule: await readUserSchedule(user.$id) }, { headers });
  } catch (error) { return failure(error); }
}

export async function PUT(request: Request) {
  try {
    requireSameOrigin(request);
    await enforceRequestRateLimit(request, "schedule-write", 90, 3_000);
    const user = await requireVerifiedUser(readBearerToken(request));
    if (request.headers.get("x-schedule-owner") !== user.$id) throw new RequestSecurityError(403);
    if (!await consumeRateLimit("schedule-write-user", user.$id, 60, 60_000)) throw new RequestSecurityError(429);
    const input = await readRequestJson(request, 1_048_576);
    if (!input || typeof input !== "object" || Array.isArray(input)
      || "userId" in input || "permissions" in input || "$id" in input) throw new RequestSecurityError(400);
    return NextResponse.json({ userId: user.$id, row: await writeUserSchedule(user.$id, input) }, { headers });
  } catch (error) { return failure(error); }
}
