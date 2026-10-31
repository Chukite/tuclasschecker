import { NextResponse } from "next/server";
import { enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { RequestSecurityError } from "@/lib/request-security";

const CLIENT_ID_PATTERN = /^[\w-]+\.apps\.googleusercontent\.com$/;

export async function GET(request: Request) {
  try {
    await enforceRequestRateLimit(request, "google-config", 60, 1_000);
    let clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      const endpoint = process.env.APPWRITE_ENDPOINT || process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
      const project = process.env.APPWRITE_PROJECT_ID || process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
      if (!endpoint || !project) throw new Error("Missing configuration");

      // The existing OAuth redirect contains the public Google client ID. Read
      // only the redirect, never exchange a code or send a server API key.
      const url = new URL(`${endpoint.replace(/\/$/, "")}/account/sessions/oauth2/google`);
      url.searchParams.set("project", project);
      const response = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) throw new Error("Provider unavailable");
      const location = new URL(response.headers.get("location") || "");
      if (location.origin !== "https://accounts.google.com") throw new Error("Unexpected provider");
      clientId = location.searchParams.get("client_id") || "";
    }

    if (!CLIENT_ID_PATTERN.test(clientId)) throw new Error("Invalid client ID");
    return NextResponse.json({ clientId }, {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
    });
  } catch (error) {
    // Do not expose upstream URLs, secrets, HTML diagnostics, or configuration.
    return NextResponse.json({ error: "Google sign-in is unavailable." }, {
      status: error instanceof RequestSecurityError ? error.status : 503,
      headers: { "Cache-Control": "no-store", ...(error instanceof RequestSecurityError && error.status === 429 ? { "Retry-After": "60" } : {}) },
    });
  }
}
