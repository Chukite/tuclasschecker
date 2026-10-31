import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requireVerifiedUser } from "./user-auth";

beforeEach(() => {
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ $id: "owner", email: "owner@example.test", emailVerification: true })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("verified server account boundary", () => {
  it("validates the token directly against Appwrite without an API key", async () => {
    expect((await requireVerifiedUser("test-jwt")).$id).toBe("owner");
    expect(fetch).toHaveBeenCalledWith("https://appwrite.test/v1/account", expect.objectContaining({
      cache: "no-store", signal: expect.any(AbortSignal),
      headers: { "X-Appwrite-Project": "project", "X-Appwrite-JWT": "test-jwt" },
    }));
  });
  it.each([false, undefined])("rejects verification state %s", async (verified) => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ $id: "owner", email: "owner@example.test", emailVerification: verified }));
    await expect(requireVerifiedUser("test-jwt")).rejects.toMatchObject({ status: 403 });
  });
  it("rejects a blocked user", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ $id: "owner", email: "owner@example.test", emailVerification: true, status: false }));
    await expect(requireVerifiedUser("test-jwt")).rejects.toMatchObject({ status: 403 });
  });
  it("bounds JWT size before the upstream request", async () => {
    await expect(requireVerifiedUser("x".repeat(8_193))).rejects.toMatchObject({ status: 401 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("fails closed during an upstream outage", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("private provider detail"));
    await expect(requireVerifiedUser("test-jwt")).rejects.toMatchObject({ status: 503 });
  });
});
