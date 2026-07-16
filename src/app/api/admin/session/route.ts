import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, AdminAuthorizationError, authorizeAdminUser, getAppwriteUserForJwt } from "@/lib/admin-auth";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
    if (contentType !== "application/json" || (origin && origin !== new URL(request.url).origin) || (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")) {
      throw new AdminAuthorizationError();
    }
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 10_000) throw new AdminAuthorizationError();
    const body = await request.json() as { jwt?: unknown };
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
  } catch {
    return NextResponse.json({ error: "Access unavailable." }, { status: 401 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
