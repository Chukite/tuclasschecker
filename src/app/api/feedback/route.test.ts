import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { resetFeedbackRateLimitForTests } from "@/lib/feedback-rate-limit";
import { resetApiRateLimitsForTests } from "@/lib/api-rate-limit";
import { POST } from "./route";

function request(body: Record<string, unknown>, ip = "203.0.113.10") {
  return new Request("http://localhost/api/feedback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": ip,
      Authorization: "Bearer must-not-be-forwarded",
      Cookie: "session=must-not-be-forwarded",
    },
    body: JSON.stringify({
      category: "bug",
      message: "The timetable has a visible layout problem.",
      contact: "student@example.com",
      page: "https://example.test/credit?secret=remove-me",
      website: "",
      startedAt: Date.now() - 3_000,
      ...body,
    }),
  });
}

describe("Discord feedback relay", () => {
  beforeEach(() => {
    process.env.DISCORD_FEEDBACK_WEBHOOK_URL = "https://discord.test/api/webhooks/secret";
    process.env.FEEDBACK_RATE_LIMIT_SECRET = "test-rate-limit-secret";
    resetFeedbackRateLimitForTests();
    resetApiRateLimitsForTests();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204 }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("forwards a valid sanitized embed with mentions disabled", async () => {
    const response = await POST(request({ message: "Please alert @everyone and <@123456789> about this bug." }));
    expect(response.status).toBe(201);
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe(process.env.DISCORD_FEEDBACK_WEBHOOK_URL);
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    const payload = JSON.parse(String(init?.body));
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0].description).toContain("@\u200Beveryone");
    expect(payload.embeds[0].description).toContain("<@\u200B123456789>");
    expect(payload.embeds[0].fields.find((field: { name: string }) => field.name === "Page").value).toBe("/credit");
    expect(String(init?.body)).not.toContain("must-not-be-forwarded");
  });

  it.each([
    ["invalid category", { category: "security" }],
    ["short message", { message: "too short" }],
    ["long message", { message: "x".repeat(2_001) }],
    ["honeypot", { website: "https://spam.test" }],
    ["unrealistically fast submission", { startedAt: Date.now() }],
  ])("rejects %s without calling Discord", async (_label, body) => {
    const response = await POST(request(body));
    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("enforces the server-side rate limit", async () => {
    for (let index = 0; index < 5; index += 1) {
      expect((await POST(request({ contact: "" }))).status).toBe(201);
    }
    const limited = await POST(request({ contact: "" }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("600");
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it("rejects cross-site browser submissions", async () => {
    const crossSite = new Request("https://tucc.test/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://attacker.test",
        "Sec-Fetch-Site": "cross-site",
      },
      body: JSON.stringify({}),
    });

    expect((await POST(crossSite)).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("accepts a same-origin submission behind the production proxy", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tuclasscheck.chukite.me");
    const proxied = new Request("http://127.0.0.1:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://tuclasscheck.chukite.me",
        "Sec-Fetch-Site": "same-origin",
        "X-Forwarded-Host": "tuclasscheck.chukite.me",
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({
        category: "bug",
        message: "The timetable has a visible layout problem.",
        page: "/",
        website: "",
        startedAt: Date.now() - 3_000,
      }),
    });

    expect((await POST(proxied)).status).toBe(201);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("returns a safe error for Discord failure without leaking details", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 401 } as Response);
    const response = await POST(request({}));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Feedback could not be sent." });
  });

  it("times out a stalled Discord request", async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
    const result = POST(request({}));
    await vi.advanceTimersByTimeAsync(5_100);
    const response = await result;
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Feedback could not be sent." });
  });

  it("requires JSON and enforces the body size limit", async () => {
    const nonJson = await POST(new Request("http://localhost/api/feedback", { method: "POST", body: "hello" }));
    expect(nonJson.status).toBe(415);
    const oversized = await POST(new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": "9000" },
      body: "{}",
    }));
    expect(oversized.status).toBe(413);
    expect(fetch).not.toHaveBeenCalled();
  });
});
