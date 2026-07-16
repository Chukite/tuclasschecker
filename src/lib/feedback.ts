import { createHash, randomUUID } from "node:crypto";
import { FEEDBACK_CATEGORIES, sanitizePlainText, type FeedbackSubmission } from "./content-types";

export class FeedbackValidationError extends Error {}

export function escapeDiscordMentions(value: string) {
  return value.replace(/@/g, "@\u200B");
}

function safePage(value: unknown) {
  const text = sanitizePlainText(value, 501);
  if (text.length > 500) throw new FeedbackValidationError();
  if (!text) return undefined;
  try {
    const url = new URL(text, "https://tu-class-check.invalid");
    return url.pathname.slice(0, 500);
  } catch {
    return text.split(/[?#]/, 1)[0].slice(0, 500);
  }
}

export function validateFeedbackSubmission(input: unknown, now = Date.now()): FeedbackSubmission {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new FeedbackValidationError();
  const value = input as Record<string, unknown>;
  if (typeof value.category !== "string" || !FEEDBACK_CATEGORIES.includes(value.category as never)) {
    throw new FeedbackValidationError();
  }
  const message = sanitizePlainText(value.message, 2_001);
  if (message.length < 10 || message.length > 2_000) throw new FeedbackValidationError();
  const contact = sanitizePlainText(value.contact, 201);
  if (contact.length > 200) throw new FeedbackValidationError();
  const website = sanitizePlainText(value.website, 200);
  if (website) throw new FeedbackValidationError();
  if (typeof value.startedAt !== "number" || !Number.isFinite(value.startedAt)) throw new FeedbackValidationError();
  const elapsed = now - value.startedAt;
  if (elapsed < 2_000 || elapsed > 24 * 60 * 60 * 1_000) throw new FeedbackValidationError();
  return {
    category: value.category as FeedbackSubmission["category"],
    message,
    contact: contact || undefined,
    page: safePage(value.page),
    website: "",
    startedAt: value.startedAt,
  };
}

export function feedbackIdentifier(request: Request) {
  const forwarded = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim()
    || "unknown";
  const salt = process.env.FEEDBACK_RATE_LIMIT_SECRET || process.env.APPWRITE_PROJECT_ID || "local-development";
  return createHash("sha256").update(`${salt}:${forwarded.slice(0, 128)}`).digest("hex");
}

export function discordFeedbackPayload(submission: FeedbackSubmission, timestamp = new Date()) {
  const requestId = randomUUID().replace(/-/g, "").slice(0, 10);
  const fields = [
    { name: "Category", value: escapeDiscordMentions(submission.category), inline: true },
    { name: "Page", value: escapeDiscordMentions(submission.page || "Not provided"), inline: true },
  ];
  if (submission.contact) fields.push({ name: "Optional contact", value: escapeDiscordMentions(submission.contact), inline: false });
  return {
    requestId,
    body: {
      username: "TU Class Check Feedback",
      allowed_mentions: { parse: [] as string[] },
      embeds: [{
        title: "New TU Class Check feedback",
        description: escapeDiscordMentions(submission.message),
        color: 0xa61d3f,
        fields,
        footer: { text: `TU Class Check · Request ${requestId}` },
        timestamp: timestamp.toISOString(),
      }],
    },
  };
}
