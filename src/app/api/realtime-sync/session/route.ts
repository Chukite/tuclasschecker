import { NextResponse } from "next/server";
import {
  getRealtimeSyncStatus,
  heartbeatRealtimeSession,
  joinRealtimeSession,
  leaveRealtimeSession,
} from "@/lib/realtime-sync-store";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function resolveUserIdFromRequest(
  request: Request,
  bodyJwt?: unknown,
): Promise<string | null> {
  // Check Authorization header or body jwt
  const authHeader = request.headers.get("Authorization");
  let jwt: string | null = null;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    jwt = authHeader.slice(7).trim();
  } else if (typeof bodyJwt === "string" && bodyJwt.trim().length > 0) {
    jwt = bodyJwt.trim();
  }

  // If testing or bypass header in non-production
  const testUserId = request.headers.get("X-Test-User-Id");
  if (process.env.NODE_ENV !== "production" && testUserId) {
    return testUserId;
  }

  if (!jwt) return null;

  const endpoint = process.env.APPWRITE_ENDPOINT || process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
  const projectId = process.env.APPWRITE_PROJECT_ID || process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

  if (!endpoint || !projectId) {
    // If Appwrite is not configured in this environment, reject
    return null;
  }

  try {
    const response = await fetch(`${endpoint.replace(/\/$/, "")}/account`, {
      cache: "no-store",
      headers: {
        "X-Appwrite-Project": projectId,
        "X-Appwrite-JWT": jwt,
      },
    });
    if (!response.ok) return null;
    const account = (await response.json()) as { $id?: string };
    return typeof account.$id === "string" ? account.$id : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const userId = await resolveUserIdFromRequest(request);
    const status = getRealtimeSyncStatus(userId ?? undefined);
    return NextResponse.json(status, { headers: NO_CACHE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "Unable to load realtime sync status" },
      { status: 500, headers: NO_CACHE_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_CACHE_HEADERS });
    }

    const { action, deviceId, jwt } = body;
    if (typeof deviceId !== "string" || !deviceId.trim() || deviceId.length > 128) {
      return NextResponse.json({ error: "A valid deviceId is required" }, { status: 400, headers: NO_CACHE_HEADERS });
    }

    const userId = await resolveUserIdFromRequest(request, jwt);
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required. Only logged-in users can use realtime sync." },
        { status: 401, headers: NO_CACHE_HEADERS },
      );
    }

    const trimmedDeviceId = deviceId.trim();

    if (action === "join") {
      const result = joinRealtimeSession(userId, trimmedDeviceId);
      if (!result.ok) {
        const statusCode = result.error === "capacity-full" ? 429 : 409;
        return NextResponse.json(result, { status: statusCode, headers: NO_CACHE_HEADERS });
      }
      return NextResponse.json(result, { status: 200, headers: NO_CACHE_HEADERS });
    }

    if (action === "heartbeat") {
      const result = heartbeatRealtimeSession(userId, trimmedDeviceId);
      if (!result.ok) {
        const statusCode = result.error === "capacity-full" ? 429 : 409;
        return NextResponse.json(result, { status: statusCode, headers: NO_CACHE_HEADERS });
      }
      return NextResponse.json(result, { status: 200, headers: NO_CACHE_HEADERS });
    }

    if (action === "leave") {
      const status = leaveRealtimeSession(userId, trimmedDeviceId);
      return NextResponse.json({ ok: true, ...status }, { status: 200, headers: NO_CACHE_HEADERS });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400, headers: NO_CACHE_HEADERS });
  } catch (error) {
    console.error("Realtime sync session error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: NO_CACHE_HEADERS },
    );
  }
}
