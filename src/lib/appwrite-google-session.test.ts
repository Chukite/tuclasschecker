import { Client } from "appwrite";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

describe("Google ID-token Appwrite session", () => {
  it("uses the shared SDK transport before reading the account", async () => {
    vi.stubEnv("NEXT_PUBLIC_APPWRITE_ENDPOINT", "https://appwrite.test/v1/");
    vi.stubEnv("NEXT_PUBLIC_APPWRITE_PROJECT_ID", "project-id");
    vi.resetModules();
    const authUser = { $id: "existing-account", emailVerification: true, prefs: { campusId: 2 } };
    const call = vi.spyOn(Client.prototype, "call").mockResolvedValueOnce({ $id: "session" }).mockResolvedValueOnce(authUser);
    const { signInWithGoogleIdToken } = await import("./appwrite");
    expect(await signInWithGoogleIdToken("test-id-token", "test-nonce")).toBe(authUser);
    expect(call).toHaveBeenNthCalledWith(1, "post", new URL("https://appwrite.test/v1/account/sessions/id-token"),
      { "X-Appwrite-Project": "project-id", "content-type": "application/json", accept: "application/json" },
      { provider: "google", idToken: "test-id-token", nonce: "test-nonce" });
    expect(call.mock.calls[1][0]).toBe("get");
  });

  it("does not read a guest account after session creation fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_APPWRITE_ENDPOINT", "https://appwrite.test/v1");
    vi.stubEnv("NEXT_PUBLIC_APPWRITE_PROJECT_ID", "project-id");
    vi.resetModules();
    const call = vi.spyOn(Client.prototype, "call").mockRejectedValueOnce(new Error("provider unavailable"));
    const { signInWithGoogleIdToken } = await import("./appwrite");
    await expect(signInWithGoogleIdToken("test-id-token", "test-nonce")).rejects.toThrow("provider unavailable");
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("sends the project ID and nonce through the real SDK request preparation", async () => {
    vi.stubEnv("NEXT_PUBLIC_APPWRITE_ENDPOINT", "https://appwrite.test/v1");
    vi.stubEnv("NEXT_PUBLIC_APPWRITE_PROJECT_ID", "project-id");
    vi.resetModules();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 401, type: "user_oauth2_token_invalid", message: "Malformed token",
    }), { status: 401, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const { signInWithGoogleIdToken } = await import("./appwrite");
    await expect(signInWithGoogleIdToken("test-id-token", "test-nonce")).rejects.toMatchObject({ type: "user_oauth2_token_invalid" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: { "X-Appwrite-Project": "project-id" },
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ provider: "google", idToken: "test-id-token", nonce: "test-nonce" });
  });
});
