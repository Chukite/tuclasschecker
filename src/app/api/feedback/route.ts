import { NextResponse } from "next/server";
import { discordFeedbackPayload, feedbackIdentifier, FeedbackValidationError, validateFeedbackSubmission } from "@/lib/feedback";
import { feedbackRateLimiter } from "@/lib/feedback-rate-limit";
import { consumeRateLimit } from "@/lib/api-rate-limit";
import { readRequestJson, requireSameOrigin, RequestSecurityError } from "@/lib/request-security";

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

export async function POST(request: Request) {
  let submission;
  try {
    requireSameOrigin(request);
    submission = validateFeedbackSubmission(await readRequestJson(request, MAX_BODY_BYTES));
    if (!await consumeRateLimit("feedback-global", "all", 50, 600_000)
      || !await feedbackRateLimiter.consume(feedbackIdentifier(request))) return genericError(429);
  } catch (error) {
    if (error instanceof RequestSecurityError) return genericError(error.status);
    if (!(error instanceof FeedbackValidationError) && !(error instanceof SyntaxError)) {
      console.error("Feedback validation failed", error instanceof Error ? error.name : "UnknownError");
    }
    return genericError(400);
  }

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
