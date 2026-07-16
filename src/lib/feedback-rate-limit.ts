import "server-only";

export interface FeedbackRateLimiter {
  consume(identifier: string, now?: number): Promise<boolean>;
}

const WINDOW_MS = 10 * 60 * 1_000;
const MAX_SUBMISSIONS = 5;

class InMemoryFeedbackRateLimiter implements FeedbackRateLimiter {
  private attempts = new Map<string, number[]>();

  async consume(identifier: string, now = Date.now()) {
    const recent = (this.attempts.get(identifier) || []).filter((timestamp) => now - timestamp < WINDOW_MS);
    if (recent.length >= MAX_SUBMISSIONS) {
      this.attempts.set(identifier, recent);
      return false;
    }
    recent.push(now);
    this.attempts.set(identifier, recent);
    if (this.attempts.size > 2_000) {
      for (const [key, attempts] of this.attempts) {
        if (!attempts.some((timestamp) => now - timestamp < WINDOW_MS)) this.attempts.delete(key);
      }
    }
    return true;
  }

  reset() {
    this.attempts.clear();
  }
}

const globalRateLimit = globalThis as typeof globalThis & { __tuFeedbackRateLimiter?: InMemoryFeedbackRateLimiter };
export const feedbackRateLimiter = globalRateLimit.__tuFeedbackRateLimiter ?? new InMemoryFeedbackRateLimiter();
if (process.env.NODE_ENV !== "production") globalRateLimit.__tuFeedbackRateLimiter = feedbackRateLimiter;

export function resetFeedbackRateLimitForTests() {
  if (process.env.NODE_ENV === "test") feedbackRateLimiter.reset();
}
