import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, AdminAuthorizationError, authorizeAdminUser, getAppwriteUserForJwt } from "@/lib/admin-auth";
import { parseAdminJson, validateAdminMutationRequest } from "@/lib/admin-api";
import { enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { RequestSecurityError } from "@/lib/request-security";

export async function POST(request: Request) {
  try {
    await enforceRequestRateLimit(request, "admin-session", 20, 300);
    const body = await parseAdminJson(request, 10_000) as { jwt?: unknown };
    if (typeof body.jwt !== "string") throw new AdminAuthorizationError();
    const user = authorizeAdminUser(await getAppwriteUserForJwt(body.jwt));
    const response = NextResponse.json({ userId: user.$id });
    response.cookies.set(ADMIN_SESSION_COOKIE, body.jwt, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 55 * 60,
    });
    return response;
  } catch (error) {
    if (error instanceof RequestSecurityError) return NextResponse.json({ error: "Access unavailable." }, {
      status: error.status, headers: { "Cache-Control": "no-store", ...(error.status === 429 ? { "Retry-After": "60" } : {}) },
    });
    return NextResponse.json({ error: "Access unavailable." }, { status: 401 });
  }
}

export async function DELETE(request: Request) {
  try {
    validateAdminMutationRequest(request, false);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Access unavailable." }, { status: 401 });
  }
}
