import { NextResponse } from "next/server";
import { discordFeedbackPayload, feedbackIdentifier, FeedbackValidationError, validateFeedbackSubmission } from "@/lib/feedback";
import { feedbackRateLimiter } from "@/lib/feedback-rate-limit";

const MAX_BODY_BYTES = 8_192;
const DISCORD_TIMEOUT_MS = 5_000;

function genericError(status: number) {
  return NextResponse.json(
    { error: "Feedback could not be sent." },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 ? { "Retry-After": "600" } : {}),
      },
    },
  );
}

function normalizedOrigin(value: string | null | undefined) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function publicRequestOrigin(request: Request) {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",", 1)[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (!host) return null;

  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim().toLowerCase();
  const protocol = forwardedProtocol === "http" || forwardedProtocol === "https"
    ? forwardedProtocol
    : new URL(request.url).protocol.slice(0, -1);
  return normalizedOrigin(`${protocol}://${host}`);
}

function isSameOriginSubmission(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;

  const origin = normalizedOrigin(request.headers.get("origin"));
  if (!request.headers.has("origin")) return true;
  if (!origin) return false;

  const allowedOrigins = new Set([
    normalizedOrigin(request.url),
    normalizedOrigin(process.env.NEXT_PUBLIC_SITE_URL),
    publicRequestOrigin(request),
  ].filter((value): value is string => Boolean(value)));
  return allowedOrigins.has(origin);
}

export async function POST(request: Request) {
  if (!isSameOriginSubmission(request)) return genericError(403);
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") return genericError(415);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return genericError(413);

  let submission;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return genericError(413);
    submission = validateFeedbackSubmission(JSON.parse(rawBody));
  } catch (error) {
    if (!(error instanceof FeedbackValidationError) && !(error instanceof SyntaxError)) {
      console.error("Feedback validation failed", error instanceof Error ? error.name : "UnknownError");
    }
    return genericError(400);
  }

  const identifier = feedbackIdentifier(request);
  if (!await feedbackRateLimiter.consume(identifier)) return genericError(429);

  const webhookUrl = process.env.DISCORD_FEEDBACK_WEBHOOK_URL;
  if (!webhookUrl) return genericError(503);
  const payload = discordFeedbackPayload(submission);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DISCORD_TIMEOUT_MS);
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload.body),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error("Discord feedback delivery failed", { requestId: payload.requestId, status: response.status });
      return genericError(502);
    }
    return NextResponse.json(
      { ok: true, requestId: payload.requestId },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Discord feedback delivery failed", {
      requestId: payload.requestId,
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return genericError(502);
  } finally {
    clearTimeout(timeout);
  }
}
