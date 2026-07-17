import { NextRequest, NextResponse } from "next/server";

const SENSITIVE_CALLBACK_PATHS = new Set(["/verify-email", "/reset-password"]);

function appwriteConnectSource() {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || process.env.APPWRITE_ENDPOINT;
  if (!endpoint) return "https://*.cloud.appwrite.io";
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" || process.env.NODE_ENV !== "production"
      ? url.origin
      : "https://*.cloud.appwrite.io";
  } catch {
    return "https://*.cloud.appwrite.io";
  }
}

export function contentSecurityPolicy(nonce: string) {
  const isDevelopment = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://promptpay.io",
    "font-src 'self' data:",
    `connect-src 'self' ${appwriteConnectSource()}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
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

export function proxy(request: NextRequest) {
  const isSensitiveCallback = SENSITIVE_CALLBACK_PATHS.has(request.nextUrl.pathname);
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
  return isSensitiveCallback ? hardenSensitiveResponse(response) : response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf)$).*)",
  ],
};
