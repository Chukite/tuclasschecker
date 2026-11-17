import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { _resetStoreForTesting } from "@/lib/realtime-sync-store";
import { resetApiRateLimitsForTests } from "@/lib/api-rate-limit";
import { GET, POST } from "./route";

function request(action = "join", deviceId = "dev-1", token: string | null = "test-jwt") {
  return new Request("http://localhost/api/realtime-sync/session", {
    method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ action, deviceId }),
  });
}
beforeEach(() => {
  _resetStoreForTesting(); resetApiRateLimitsForTests();
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ $id: "user-abc", email: "user@example.test", emailVerification: true })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("/api/realtime-sync/session route while realtime sync is disabled", () => {
  beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", ""); });

  it("refuses join and heartbeat from older open tabs without contacting Appwrite", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const action of ["join", "heartbeat", "leave"]) {
      const res = await POST(request(action));
      expect(res.status).toBe(410);
      expect(await res.json()).toEqual({ ok: false, error: "disabled" });
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("reports a disabled status without contacting Appwrite", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = await GET(new Request("http://localhost/api/realtime-sync/session", { headers: { Authorization: "Bearer test-jwt" } }));
    expect(await res.json()).toMatchObject({ enabled: false, userActive: false, deviceCount: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("/api/realtime-sync/session route", () => {
  it("GET returns only aggregate status for an unauthenticated caller", async () => {
    const res = await GET(new Request("http://localhost/api/realtime-sync/session"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ activeUsers: 0, maxUsers: 250, userActive: false });
  });
  it("rejects an unauthenticated caller and the former development bypass", async () => {
    const req = request("join", "dev-1", null);
    req.headers.set("X-Test-User-Id", "victim");
    expect((await POST(req)).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("allows a verified user to join, heartbeat and leave", async () => {
    expect(await (await POST(request())).json()).toMatchObject({ ok: true, activeUsers: 1, deviceCount: 1 });
    expect((await POST(request("heartbeat"))).status).toBe(200);
    expect(await (await POST(request("leave"))).json()).toMatchObject({ ok: true, activeUsers: 0 });
  });
  it("rejects a third device", async () => {
    expect((await POST(request("join", "dev-1"))).status).toBe(200);
    expect((await POST(request("join", "dev-2"))).status).toBe(200);
    const response = await POST(request("join", "dev-3"));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "device-limit" });
  });
  it("rejects an unverified account even with a valid Appwrite session", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ $id: "user-abc", email: "user@example.test", emailVerification: false }));
    expect((await POST(request())).status).toBe(403);
  });
  it("rejects oversized JWTs before contacting Appwrite", async () => {
    expect((await POST(request("join", "dev-1", "x".repeat(8_193)))).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects oversized chunked JSON before authentication", async () => {
    const req = new Request("http://localhost/api/realtime-sync/session", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ padding: "x".repeat(11_000) }),
    });
    expect((await POST(req)).status).toBe(413);
    expect(fetch).not.toHaveBeenCalled();
  });
});
