import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), lease: vi.fn() }));
vi.mock("@/lib/cloud-schedule-store", () => ({ readUserSchedule: mocks.read, writeUserSchedule: mocks.write }));
vi.mock("@/lib/realtime-sync-store", () => ({ realtimeLeaseActive: mocks.lease }));
import { resetApiRateLimitsForTests } from "@/lib/api-rate-limit";
import { GET, PUT } from "./route";

const schedule = { courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en" };
function request(method = "GET", body?: object, search = "") {
  return new Request(`https://site.test/api/schedule${search}`, { method,
    headers: { Authorization: "Bearer valid-user-token", "X-Schedule-Owner": "owner", "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
beforeEach(() => {
  resetApiRateLimitsForTests();
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ $id: "owner", email: "owner@example.test", emailVerification: true })));
  mocks.read.mockReset().mockResolvedValue(null);
  mocks.write.mockReset().mockResolvedValue({ $id: "owner", $updatedAt: "2026-10-13T12:00:00Z" });
  mocks.lease.mockReset().mockResolvedValue(true);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("private schedule API", () => {
  it("derives read ownership exclusively from the verified account", async () => {
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(mocks.read).toHaveBeenCalledWith("owner");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect((await GET(request("GET", undefined, "?userId=victim"))).status).toBe(400);
    expect(mocks.read).toHaveBeenCalledTimes(1);
  });
  it.each(["userId", "$id", "permissions"])("rejects client-supplied %s ownership or access controls", async (field) => {
    expect((await PUT(request("PUT", { ...schedule, [field]: "victim" }))).status).toBe(400);
    expect(mocks.write).not.toHaveBeenCalled();
  });
  it("writes only to the authenticated account", async () => {
    expect((await PUT(request("PUT", schedule))).status).toBe(200);
    expect(mocks.write).toHaveBeenCalledWith("owner", schedule);
  });
  it("does not overwrite another account when the browser session changes during a save", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ $id: "new-owner", email: "new@example.test", emailVerification: true }));
    expect((await PUT(request("PUT", schedule))).status).toBe(403);
    expect(mocks.write).not.toHaveBeenCalled();
  });
  it("rejects an unverified session without reading or writing schedules", async () => {
    vi.mocked(fetch).mockImplementation(async () => Response.json({ $id: "owner", email: "owner@example.test", emailVerification: false }));
    expect((await GET(request())).status).toBe(403);
    expect((await PUT(request("PUT", schedule))).status).toBe(403);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(mocks.write).not.toHaveBeenCalled();
  });
  it("refuses background updates after a device lease expires", async () => {
    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    mocks.lease.mockResolvedValue(false);
    expect((await GET(request("GET", undefined, "?deviceId=device-1"))).status).toBe(403);
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it("serves a leased background update while realtime sync is enabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    expect((await GET(request("GET", undefined, "?deviceId=device-1"))).status).toBe(200);
    expect(mocks.lease).toHaveBeenCalledWith("owner", "device-1");
  });
  it("refuses realtime background polls while realtime sync is disabled, before any Appwrite call", async () => {
    expect((await GET(request("GET", undefined, "?deviceId=device-1"))).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.lease).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
    // Ordinary loads still work.
    expect((await GET(request())).status).toBe(200);
  });
  it("rejects cross-site writes before using the bearer token", async () => {
    const req = request("PUT", schedule);
    req.headers.set("origin", "https://evil.test");
    expect((await PUT(req)).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});
