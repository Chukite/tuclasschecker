import { afterEach, describe, expect, it, vi } from "vitest";
import { readRequestJson, requireSameOrigin } from "./request-security";

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
describe("bounded request parsing", () => {
  it("cancels a chunked body before consuming the complete payload", async () => {
    let chunks = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) { chunks++; controller.enqueue(new Uint8Array(512).fill(32)); },
      cancel() { cancelled = true; },
    });
    const request = new Request("https://site.test/api", { method: "POST", headers: { "Content-Type": "application/json" }, body, duplex: "half" } as RequestInit);
    await expect(readRequestJson(request, 1_024)).rejects.toMatchObject({ status: 413 });
    expect(cancelled).toBe(true);
    expect(chunks).toBeLessThanOrEqual(4);
  });
  it.each(["NaN", "-1", "999999999999999999999"])("rejects invalid declared length %s", async (length) => {
    const request = new Request("https://site.test/api", { method: "POST", headers: { "content-type": "application/json", "content-length": length }, body: "{}" });
    await expect(readRequestJson(request, 1_024)).rejects.toMatchObject({ status: 413 });
  });
  it("cancels a stalled request body after the read deadline", async () => {
    vi.useFakeTimers();
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({ cancel() { cancelled = true; } });
    const request = new Request("https://site.test/api", { method: "POST", headers: { "Content-Type": "application/json" }, body, duplex: "half" } as RequestInit);
    const rejected = expect(readRequestJson(request, 1_024)).rejects.toMatchObject({ status: 408 });
    await vi.advanceTimersByTimeAsync(10_001);
    await rejected;
    expect(cancelled).toBe(true);
  });
  it("does not accept a forged forwarded host as an allowed origin", () => {
    const request = new Request("https://site.test/api", { headers: { origin: "https://evil.test", "x-forwarded-host": "evil.test", "x-forwarded-proto": "https" } });
    expect(() => requireSameOrigin(request)).toThrow();
  });
  it("accepts the configured public origin behind an internal hosting URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.test");
    expect(() => requireSameOrigin(new Request("http://127.0.0.1/api", { headers: { origin: "https://site.test" } }))).not.toThrow();
  });
});
