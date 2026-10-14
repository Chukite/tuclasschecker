import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("./appwrite-server", async () => ({ ...await vi.importActual<typeof import("./appwrite-server")>("./appwrite-server"), appwriteServerFetch: mocks.fetch }));
import { AppwriteServerError } from "./appwrite-server";
import { consumeSharedRateLimit, rateLimitIdentifier, resetApiRateLimitsForTests, trustedClientAddress } from "./api-rate-limit";

beforeEach(() => {
  resetApiRateLimitsForTests();
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubEnv("APPWRITE_API_KEY", "test-server-key");
  vi.stubEnv("APPWRITE_DATABASE_ID", "database");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("TRUSTED_PROXY_SECRET", "");
  mocks.fetch.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("distributed API rate limits", () => {
  it("counts concurrent attempts atomically across callers", async () => {
    const counts = new Map<string, number>();
    mocks.fetch.mockImplementation(async (path: string, init: { method: string; body: { max?: number; rowId?: string } }) => {
      if (init.method === "DELETE") return {};
      if (init.method === "POST") {
        if (counts.has(init.body.rowId!)) throw new AppwriteServerError(409);
        counts.set(init.body.rowId!, 1); return {};
      }
      const id = path.split("/").at(-3)!;
      if (!counts.has(id)) throw new AppwriteServerError(404, undefined, "row_not_found");
      if (counts.get(id)! >= init.body.max!) throw new AppwriteServerError(400, undefined, "column_limit_exceeded");
      counts.set(id, counts.get(id)! + 1); return {};
    });
    const results = await Promise.all(Array.from({ length: 20 }, () => consumeSharedRateLimit("feedback", "same-client", 5, 600_000)));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect([...counts.values()]).toEqual([5]);
  });
  it("fails closed when shared storage fails", async () => {
    mocks.fetch.mockRejectedValue(new AppwriteServerError(503));
    await expect(consumeSharedRateLimit("feedback", "client", 5, 600_000)).rejects.toMatchObject({ status: 503 });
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
  it("limits cleanup to expired counter rows, preserving schedules and leases", async () => {
    mocks.fetch.mockResolvedValue({});
    await consumeSharedRateLimit("search", "client", 5, 60_000);
    const cleanup = mocks.fetch.mock.calls.find(([, init]) => init.method === "DELETE");
    expect(cleanup?.[0]).toContain("/tables/security_state/rows");
    expect(cleanup?.[1].body.queries.map((value: string) => JSON.parse(value))).toEqual(expect.arrayContaining([
      expect.objectContaining({ method: "equal", attribute: "kind", values: ["rate"] }),
      expect.objectContaining({ method: "lessThan", attribute: "expires_at" }),
    ]));
  });
});
