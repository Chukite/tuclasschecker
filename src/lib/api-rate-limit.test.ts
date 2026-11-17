import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("./appwrite-server", async () => ({ ...await vi.importActual<typeof import("./appwrite-server")>("./appwrite-server"), appwriteServerFetch: mocks.fetch }));
import { consumeRateLimit, enforceRequestRateLimit, rateLimitIdentifier, resetApiRateLimitsForTests, trustedClientAddress } from "./api-rate-limit";

beforeEach(() => {
  resetApiRateLimitsForTests();
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubEnv("APPWRITE_API_KEY", "test-server-key");
  vi.stubEnv("APPWRITE_DATABASE_ID", "database");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("TRUSTED_PROXY_SECRET", "");
  mocks.fetch.mockReset();
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("process-local API rate limits", () => {
  it("never reads or writes Appwrite rows, even in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (let attempt = 0; attempt < 10; attempt++) await consumeRateLimit("search", "client", 5, 60_000);
    await enforceRequestRateLimit(new Request("https://site.test"), "schedule-read");

    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("caps attempts within a window and allows them again once it expires", async () => {
    const start = 1_000_000;
    const results = await Promise.all(Array.from({ length: 8 }, () => consumeRateLimit("feedback", "same-client", 5, 60_000, start)));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(await consumeRateLimit("feedback", "other-client", 5, 60_000, start)).toBe(true);
    expect(await consumeRateLimit("feedback", "same-client", 5, 60_000, start + 60_000)).toBe(true);
  });
  it("rejects with 429 once a request limit is reached", async () => {
    const request = new Request("https://site.test");
    await enforceRequestRateLimit(request, "admin-session", 1, 10);
    await expect(enforceRequestRateLimit(request, "admin-session", 1, 10)).rejects.toMatchObject({ status: 429 });
  });
  it("never trusts a visitor-supplied Cloudflare or forwarded IP header", () => {
    const a = new Request("https://site.test", { headers: { "cf-connecting-ip": "192.0.2.1", "x-forwarded-for": "192.0.2.1" } });
    const b = new Request("https://site.test", { headers: { "cf-connecting-ip": "192.0.2.2" } });
    expect(trustedClientAddress(a)).toBe("unknown");
    expect(rateLimitIdentifier(trustedClientAddress(a))).toBe(rateLimitIdentifier(trustedClientAddress(b)));
  });
  it("requires a matching proxy secret before accepting its client address", () => {
    vi.stubEnv("TRUSTED_PROXY_SECRET", "s".repeat(40));
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "cf-connecting-ip");
    const req = new Request("https://site.test", { headers: { "cf-connecting-ip": "192.0.2.1", "x-tucc-proxy-secret": "wrong" } });
    expect(trustedClientAddress(req)).toBe("unknown");
    req.headers.set("x-tucc-proxy-secret", "s".repeat(40));
    expect(trustedClientAddress(req)).toBe("192.0.2.1");
  });
});
