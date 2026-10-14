import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("public Google sign-in configuration", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
    vi.stubEnv("APPWRITE_PROJECT_ID", "project-id");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.test");
    vi.stubEnv("APPWRITE_API_KEY", "server-secret-must-not-be-used");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it.each([301, 302])("returns only the existing public client ID without credentials or following Google redirects (%i)", async (status) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, {
      status,
      headers: { location: "https://accounts.google.com/o/oauth2/v2/auth?client_id=client.apps.googleusercontent.com&state=private-state" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET(new Request("https://site.test/api/auth/google/config"));
    expect(await response.json()).toEqual({ clientId: "client.apps.googleusercontent.com" });
    expect(response.headers.get("Cache-Control")).toContain("public");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url.origin).toBe("https://appwrite.test");
    expect(options.redirect).toBe("manual");
    expect(options.headers).toBeUndefined();
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("server-secret");
  });

  it.each([
    [302, "https://untrusted.test/?client_id=client.apps.googleusercontent.com"],
    [302, "https://accounts.google.com/?client_id=not-a-client"],
    [412, "https://accounts.google.com/?client_id=client.apps.googleusercontent.com"],
  ])("rejects unsafe or unavailable provider responses (%i)", async (status, location) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status, headers: { location } })));
    const response = await GET(new Request("https://site.test/api/auth/google/config"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Google sign-in is unavailable." });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("supports an explicit public client ID without depending on browser OAuth", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "configured.apps.googleusercontent.com");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await (await GET(new Request("https://site.test/api/auth/google/config"))).json()).toEqual({ clientId: "configured.apps.googleusercontent.com" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
