import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConnectionRequestUnavailable, decideGrant, disconnectConnection, listConnections, loadGrant, resumeAuthorization } from "./consent";

const call = vi.hoisted(() => vi.fn());
const createUserJwt = vi.hoisted(() => vi.fn());
vi.mock("@/lib/appwrite", () => ({
  appwriteClient: { config: { endpoint: "https://auth.study.example/v1", project: "test-project" }, call },
  createUserJwt,
}));

const resource = "https://study.example/api/mcp";
const callback = "http://127.0.0.1:1455/callback";
const readScope = "tucc.schedule.read";
const writeScope = "tucc.schedule.write";
const validGrant = {
  grantId: "test-grant", userId: "test-student", redirectUri: callback,
  destination: "127.0.0.1:1455", name: "Test AI client", canWrite: true,
};
const sameOrigin = vi.fn();

beforeEach(() => {
  call.mockReset();
  sameOrigin.mockReset();
  createUserJwt.mockReset().mockResolvedValue({ jwt: "test-browser-jwt" });
  vi.stubGlobal("fetch", sameOrigin);
});
afterEach(() => vi.unstubAllGlobals());

describe("MCP consent", () => {
  it.each([readScope, `openid email profile ${writeScope}`])("preserves the requested scope, resource and PKCE after login", async (scope) => {
    const codeChallenge = "x".repeat(43);
    const params = new URLSearchParams({
      client_id: "test-app", redirect_uri: callback, response_type: "code", state: "callback-state",
      code_challenge_method: "S256", code_challenge: codeChallenge, resource, scope,
    });
    call.mockResolvedValue({ grantId: "test-grant" });
    await expect(resumeAuthorization(params, resource)).resolves.toEqual({ grantId: "test-grant" });
    expect(call).toHaveBeenCalledWith("post", new URL("https://auth.study.example/v1/oauth2/test-project/authorize"),
      expect.objectContaining({ "content-type": "application/json" }),
      expect.objectContaining({ resource: [resource], code_challenge: codeChallenge, state: "callback-state", scope }));
    params.set("resource", "https://unrelated.example/api/mcp");
    await expect(resumeAuthorization(params, resource)).rejects.toThrow("Invalid OAuth request");
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("reviews and approves a grant through the dev site with the current account JWT", async () => {
    sameOrigin.mockResolvedValueOnce(Response.json({ grant: validGrant }));
    const grant = await loadGrant("test-grant", "test-student");
    expect(grant).toEqual(validGrant);
    const [url, init] = sameOrigin.mock.calls[0];
    expect(url).toBe("/api/mcp/consent");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-browser-jwt");
    expect(new Headers(init.headers).get("x-consent-owner")).toBe("test-student");
    expect(JSON.parse(init.body)).toEqual({ grantId: "test-grant", action: "review" });

    sameOrigin.mockResolvedValueOnce(Response.json({ redirectUrl: `${callback}?code=sample-code` }));
    await expect(decideGrant(grant, true)).resolves.toBe(`${callback}?code=sample-code`);
    expect(JSON.parse(sameOrigin.mock.calls[1][1].body)).toEqual({ grantId: "test-grant", action: "approve" });
    expect(createUserJwt).toHaveBeenCalledTimes(2);

    sameOrigin.mockResolvedValueOnce(Response.json({ redirectUrl: "https://other.example/callback?code=sample-code" }));
    await expect(decideGrant(grant, true)).rejects.toThrow("Invalid callback");
  });

  it("distinguishes an account mismatch from a grant that is gone", async () => {
    sameOrigin.mockResolvedValueOnce(Response.json({ code: "account-mismatch" }, { status: 403 }));
    await expect(loadGrant("test-grant", "test-student")).rejects.toMatchObject({ reason: "account-mismatch" });
    sameOrigin.mockResolvedValueOnce(Response.json({ code: "grant-unavailable" }, { status: 404 }));
    await expect(loadGrant("test-grant", "test-student")).rejects.toBeInstanceOf(ConnectionRequestUnavailable);
  });

  it("resumes an edit request with its distinct resource and rejects a read-only request to it", async () => {
    const dev = "https://tuclasscheck-mcp-dev.vercel.app/api/mcp";
    const params = new URLSearchParams({
      client_id: "test-app", redirect_uri: callback, response_type: "code", state: "callback-state",
      code_challenge_method: "S256", code_challenge: "x".repeat(43), resource: `${dev}/edit`, scope: readScope,
    });
    await expect(resumeAuthorization(params, dev)).rejects.toMatchObject({ reason: "edit-scope-required" });
    expect(call).not.toHaveBeenCalled();
    params.set("scope", writeScope);
    call.mockResolvedValue({ grantId: "test-grant" });
    await expect(resumeAuthorization(params, dev)).resolves.toEqual({ grantId: "test-grant" });
    expect(call).toHaveBeenLastCalledWith("post", expect.any(URL), expect.anything(),
      expect.objectContaining({ resource: [`${dev}/edit`], scope: writeScope }));
  });

  it("lists only the student's MCP consents and revokes through the Appwrite Account API", async () => {
    const own = { $id: "this-consent", appId: "test-app", userId: "test-student", scopes: [readScope], resources: [resource] };
    call.mockResolvedValueOnce({
      consents: [
        own, { ...own, $id: "edit-consent", scopes: [writeScope] },
        { ...own, $id: "other-resource", resources: ["https://other.example"] }, { ...own, userId: "other-user" },
      ],
    }).mockResolvedValueOnce({ name: "Test AI client" }).mockResolvedValueOnce({ name: "ChatGPT" });
    await expect(listConnections("test-student", resource)).resolves.toEqual([
      { id: "this-consent", name: "Test AI client", canWrite: false },
      { id: "edit-consent", name: "ChatGPT", canWrite: true },
    ]);
    await disconnectConnection("this-consent");
    expect(call).toHaveBeenLastCalledWith("delete", new URL("https://auth.study.example/v1/account/consents/this-consent"),
      expect.anything(), undefined);
  });
});
