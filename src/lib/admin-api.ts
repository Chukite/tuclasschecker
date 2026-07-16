import { NextResponse } from "next/server";
import { AdminAuthorizationError } from "./admin-auth";
import { AppwriteServerError } from "./appwrite-server";
import { ContentValidationError } from "./content-validation";

export function validateAdminMutationRequest(request: Request, expectsJson = true) {
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") throw new AdminAuthorizationError();
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) throw new AdminAuthorizationError();
  if (expectsJson) {
    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/json") throw new ContentValidationError("Invalid request format.");
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 16_384) throw new ContentValidationError("Request is too large.");
  }
}

export function adminApiError(error: unknown) {
  if (error instanceof AdminAuthorizationError) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (error instanceof ContentValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof AppwriteServerError) {
    return NextResponse.json({ error: "Content service is temporarily unavailable." }, { status: 503 });
  }
  console.error("Admin content request failed", error instanceof Error ? error.name : "UnknownError");
  return NextResponse.json({ error: "Unable to complete the request." }, { status: 500 });
}
