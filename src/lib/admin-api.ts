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

async function readLimitedBody(request: Request, maxBytes: number) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let result = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new ContentValidationError("Request is too large.");
      }
      result += decoder.decode(value, { stream: true });
    }
    result += decoder.decode();
    return result;
  } finally {
    reader.releaseLock();
  }
}

export async function parseAdminJson(request: Request, maxBytes = 16_384): Promise<unknown> {
  validateAdminMutationRequest(request);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (!Number.isFinite(declaredLength) || declaredLength < 0 || declaredLength > maxBytes) {
    throw new ContentValidationError("Request is too large.");
  }
  try {
    return JSON.parse(await readLimitedBody(request, maxBytes));
  } catch (error) {
    if (error instanceof ContentValidationError) throw error;
    throw new ContentValidationError("Invalid request format.");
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
