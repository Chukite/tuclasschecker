import "server-only";
import { consumeSharedRateLimit } from "./api-rate-limit";

export interface FeedbackRateLimiter {
  consume(identifier: string, now?: number): Promise<boolean>;
}

const WINDOW_MS = 10 * 60 * 1_000;
const MAX_SUBMISSIONS = 5;
const MAX_IDENTIFIERS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;

type AttemptWindow = {
  timestamps: number[];
  expiresAt: number;
};

class InMemoryFeedbackRateLimiter implements FeedbackRateLimiter {
  private attempts = new Map<string, AttemptWindow>();
  private nextSweepAt = 0;

  private sweepExpired(now: number) {
    for (const [key, entry] of this.attempts) {
      if (entry.expiresAt <= now) this.attempts.delete(key);
    }
    this.nextSweepAt = now + SWEEP_INTERVAL_MS;
  }

  async consume(identifier: string, now = Date.now()) {
    if (process.env.NODE_ENV === "production") {
      return consumeSharedRateLimit("feedback", identifier, MAX_SUBMISSIONS, WINDOW_MS, now);
    }
    if (now >= this.nextSweepAt) this.sweepExpired(now);
    const current = this.attempts.get(identifier);
    if (!current && this.attempts.size >= MAX_IDENTIFIERS) return false;

    const recent = (current?.timestamps || []).filter((timestamp) => now - timestamp < WINDOW_MS);
    if (recent.length >= MAX_SUBMISSIONS) {
      this.attempts.set(identifier, { timestamps: recent, expiresAt: recent.at(-1)! + WINDOW_MS });
      return false;
    }
    recent.push(now);
    this.attempts.set(identifier, { timestamps: recent, expiresAt: now + WINDOW_MS });
    return true;
  }

  reset() {
    this.attempts.clear();
    this.nextSweepAt = 0;
  }
}

const globalRateLimit = globalThis as typeof globalThis & { __tuFeedbackRateLimiter?: InMemoryFeedbackRateLimiter };
export const feedbackRateLimiter = globalRateLimit.__tuFeedbackRateLimiter ?? new InMemoryFeedbackRateLimiter();
if (process.env.NODE_ENV !== "production") globalRateLimit.__tuFeedbackRateLimiter = feedbackRateLimiter;

export function resetFeedbackRateLimitForTests() {
  if (process.env.NODE_ENV === "test") feedbackRateLimiter.reset();
}
