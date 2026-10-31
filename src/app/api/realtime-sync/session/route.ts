import { NextResponse } from "next/server";
import { realtimeStatus, mutateRealtime } from "@/lib/realtime-sync-store";
import { consumeRateLimit, enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { requireVerifiedUser } from "@/lib/user-auth";
import { readBearerToken, readRequestJson, requireSameOrigin, RequestSecurityError } from "@/lib/request-security";

const headers = { "Cache-Control": "private, no-store, max-age=0" };
function failure(error: unknown) {
  const status = error instanceof RequestSecurityError ? error.status : 503;
  return NextResponse.json({ error: "Realtime sync is temporarily unavailable." }, {
    status, headers: { ...headers, ...(status === 429 ? { "Retry-After": "60" } : {}) },
  });
}

export async function GET(request: Request) {
  try {
    await enforceRequestRateLimit(request, "realtime-status", 60, 3_000);
    let userId: string | undefined;
    if (request.headers.has("authorization")) userId = (await requireVerifiedUser(readBearerToken(request))).$id;
    return NextResponse.json(await realtimeStatus(userId), { headers });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    await enforceRequestRateLimit(request, "realtime-session", 120, 6_000);
    const body = await readRequestJson(request, 10_000);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new RequestSecurityError(400);
    const { action, deviceId, jwt } = body as Record<string, unknown>;
    if (!["join", "heartbeat", "leave"].includes(String(action)) || typeof deviceId !== "string"
      || !/^[a-zA-Z0-9._-]{1,128}$/.test(deviceId)) throw new RequestSecurityError(400);
    const user = await requireVerifiedUser(readBearerToken(request, jwt));
    if (!await consumeRateLimit("realtime-user", user.$id, 90, 60_000)) throw new RequestSecurityError(429);
    const result = await mutateRealtime(user.$id, deviceId, action as "join" | "heartbeat" | "leave");
    return NextResponse.json(result, { status: result.ok ? 200 : result.error === "capacity-full" ? 429 : 409, headers });
  } catch (error) { return failure(error); }
}
