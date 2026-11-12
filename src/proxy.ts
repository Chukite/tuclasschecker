import { NextRequest, NextResponse } from "next/server";
import { isGoogleOAuthResult, parseGoogleOAuthCallback } from "./lib/oauth-callback";
import { MCP_CONSENT_PATH, MCP_DEV_HOST, MCP_EDIT_METADATA_PATH, MCP_EDIT_PATH, MCP_METADATA_PATH, MCP_PATH } from "./lib/mcp/shared";

const SENSITIVE_CALLBACK_PATHS = new Set(["/verify-email", "/reset-password"]);
const GOOGLE_OAUTH_CALLBACK_PATH = "/auth/oauth/callback";

function appwriteConnectSource() {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  if (!endpoint) return "https://*.cloud.appwrite.io wss://*.cloud.appwrite.io";
  try {
    const url = new URL(endpoint);
    if (url.protocol === "https:") {
      return `${url.origin} wss://${url.host}`;
    }
    if (process.env.NODE_ENV !== "production" && url.protocol === "http:") {
      return `${url.origin} ws://${url.host}`;
    }
    return "https://*.cloud.appwrite.io wss://*.cloud.appwrite.io";
  } catch {
    return "https://*.cloud.appwrite.io wss://*.cloud.appwrite.io";
  }
}

export function contentSecurityPolicy(nonce: string) {
  const isDevelopment = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "img-src 'self' data: blob: https://promptpay.io",
    "font-src 'self' data:",
    `connect-src 'self' ${appwriteConnectSource()} https://accounts.google.com/gsi/`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src https://accounts.google.com/gsi/",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
    ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

function hardenSensitiveResponse(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  return response;
}

function fragmentRedirect(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("userId");
  const secret = request.nextUrl.searchParams.get("secret");
  if (userId === null && secret === null) return null;

  const destination = request.nextUrl.clone();
  const language = destination.searchParams.get("lang");
  destination.search = "";
  if (language === "th" || language === "en") {
    destination.searchParams.set("lang", language);
  }
  destination.hash = new URLSearchParams({
    ...(userId === null ? {} : { userId }),
    ...(secret === null ? {} : { secret }),
  }).toString();

  return hardenSensitiveResponse(NextResponse.redirect(destination, 303));
}

function googleOAuthRedirect(request: NextRequest) {
  if (request.nextUrl.pathname !== GOOGLE_OAUTH_CALLBACK_PATH) return null;

  const callback = parseGoogleOAuthCallback(request.nextUrl);
  if (!callback) return null;

  const adminLogin = request.nextUrl.searchParams.get("admin") === "login";
  const destination = request.nextUrl.clone();
  destination.pathname = adminLogin && callback.result === "google-login-success"
    ? "/admin"
    : "/";
  destination.search = "";

  if (destination.pathname === "/") {
    if (adminLogin) destination.searchParams.set("admin", "login");
    destination.searchParams.set("oauth", callback.result);
    if (callback.error) destination.searchParams.set("oauth_error", callback.error);
  }

  return hardenSensitiveResponse(NextResponse.redirect(destination, 303));
}

export function proxy(request: NextRequest) {
  if (request.nextUrl.hostname === MCP_DEV_HOST || request.headers.get("host")?.split(":")[0].toLowerCase() === MCP_DEV_HOST) {
    const path = request.nextUrl.pathname;
    if ([MCP_PATH, MCP_METADATA_PATH, MCP_EDIT_PATH, MCP_EDIT_METADATA_PATH].includes(path)) return NextResponse.next();
    return hardenSensitiveResponse(new NextResponse(null, { status: 404 }));
  }

  const isSensitiveCallback = SENSITIVE_CALLBACK_PATHS.has(request.nextUrl.pathname);
  const isOAuthCallbackPath = request.nextUrl.pathname === GOOGLE_OAUTH_CALLBACK_PATH;
  const isOAuthCallback = isGoogleOAuthResult(request.nextUrl.searchParams.get("oauth"));
  if (isOAuthCallbackPath) {
    const redirect = googleOAuthRedirect(request);
    if (redirect) return redirect;
  }
  if (isSensitiveCallback) {
    const redirect = fragmentRedirect(request);
    if (redirect) return redirect;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return isSensitiveCallback || isOAuthCallbackPath || isOAuthCallback || request.nextUrl.pathname === MCP_CONSENT_PATH
    ? hardenSensitiveResponse(response)
    : response;
}

export const config = {
  matcher: [
    // The public dev ingress must catch API routes and static assets too.
    { source: "/:path*", has: [{ type: "host", value: "tuclasscheck-mcp-dev\\.vercel\\.app" }] },
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf)$).*)",
  ],
};
