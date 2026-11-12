import { AppwriteException, Client } from "appwrite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConnectionRequestUnavailable, decideGrant, disconnectConnection, listConnections, loadGrant, resumeAuthorization } from "./consent";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/lib/appwrite", () => ({
  appwriteClient: { config: { endpoint: "https://auth.study.example/v1", project: "test-project" }, call },
}));

const resource = "https://study.example/api/mcp";
const callback = "http://127.0.0.1:1455/callback";
const scope = "tucc.schedule.read";
const writeScope = "tucc.schedule.write";
const validGrant = {
  $id: "test-grant", appId: "test-app", userId: "test-student",
  scopes: [scope, "profile", "project:all"], resources: [resource], redirectUri: callback,
};

beforeEach(() => { call.mockReset(); });

describe("MCP consent", () => {
  it("preserves the requested resource and PKCE challenge when continuing after login", async () => {
    const codeChallenge = "x".repeat(43);
    const params = new URLSearchParams({
      client_id: "test-app", redirect_uri: callback, response_type: "code", state: "callback-state",
      code_challenge_method: "S256", code_challenge: codeChallenge, resource, scope,
    });
    call.mockResolvedValue({ grantId: "test-grant" });
    await expect(resumeAuthorization(params, resource)).resolves.toEqual({ grantId: "test-grant" });
    expect(call).toHaveBeenCalledWith("post", new URL("https://auth.study.example/v1/oauth2/test-project/authorize"),
      expect.anything(), expect.objectContaining({ resource: [resource], code_challenge: codeChallenge, state: "callback-state" }));
    params.set("resource", "https://unrelated.example/api/mcp");
    await expect(resumeAuthorization(params, resource)).rejects.toThrow("Invalid OAuth request");
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("requires the student's grant and keeps a read-only request read-only", async () => {
    call.mockResolvedValueOnce({ ...validGrant, userId: "another-user" });
    await expect(loadGrant("test-grant", "test-student", resource)).rejects.toThrow("Invalid grant");

    call.mockResolvedValueOnce(validGrant).mockResolvedValueOnce({ name: "Test AI client" });
    const grant = await loadGrant("test-grant", "test-student", resource);
    expect(grant.name).toBe("Test AI client");
    expect(grant.destination).toBe("127.0.0.1:1455");
    expect(grant.canWrite).toBe(false);
    call.mockResolvedValueOnce({ redirectUrl: `${callback}?code=sample-code` });
    await expect(decideGrant(grant, true)).resolves.toBe(`${callback}?code=sample-code`);
    expect(call).toHaveBeenLastCalledWith("post", new URL("https://auth.study.example/v1/oauth2/test-project/approve"),
      expect.anything(), { grant_id: "test-grant", scope });

    call.mockResolvedValueOnce({ redirectUrl: "https://other.example/callback?code=sample-code" });
    await expect(decideGrant(grant, true)).rejects.toThrow("Invalid callback");
  });

  it("accepts a ChatGPT upgrade grant that requests only edit access plus OIDC scopes", async () => {
    const redirectUri = "https://chatgpt.com/connector_platform_oauth_redirect";
    const requestedScopes = ["openid", "email", "profile", writeScope];
    const params = new URLSearchParams({
      client_id: "test-app", redirect_uri: redirectUri, response_type: "code", state: "upgrade-state",
      code_challenge_method: "S256", code_challenge: "x".repeat(43), resource, scope: requestedScopes.join(" "),
    });
    call.mockResolvedValueOnce({ grantId: "test-grant" });
    await expect(resumeAuthorization(params, resource)).resolves.toEqual({ grantId: "test-grant" });
    expect(call).toHaveBeenLastCalledWith("post", new URL("https://auth.study.example/v1/oauth2/test-project/authorize"),
      expect.anything(), expect.objectContaining({ resource: [resource], scope: requestedScopes.join(" "), state: "upgrade-state" }));

    call.mockResolvedValueOnce({ ...validGrant, redirectUri, scopes: requestedScopes }).mockResolvedValueOnce({ name: "ChatGPT" });
    const grant = await loadGrant("test-grant", "test-student", resource);
    expect(grant).toMatchObject({ canWrite: true, scopes: [writeScope], name: "ChatGPT" });
    call.mockResolvedValueOnce({ redirectUrl: `${redirectUri}?code=sample-code` });
    await expect(decideGrant(grant, true)).resolves.toBe(`${redirectUri}?code=sample-code`);
    expect(call).toHaveBeenLastCalledWith("post", new URL("https://auth.study.example/v1/oauth2/test-project/approve"),
      expect.anything(), { grant_id: "test-grant", scope: writeScope });
  });

  it("asks for a new request when the grant is missing or for a different resource", async () => {
    call.mockRejectedValueOnce(new AppwriteException("Grant not found", 404));
    await expect(loadGrant("test-grant", "test-student", resource)).rejects.toBeInstanceOf(ConnectionRequestUnavailable);
    call.mockResolvedValueOnce({ ...validGrant, scopes: [writeScope], resources: ["https://other.example/api/mcp"] });
    await expect(loadGrant("test-grant", "test-student", resource)).rejects.toBeInstanceOf(ConnectionRequestUnavailable);
    call.mockResolvedValueOnce({ ...validGrant, scopes: ["openid", "email", "profile"] });
    await expect(loadGrant("test-grant", "test-student", resource)).rejects.toBeInstanceOf(ConnectionRequestUnavailable);
  });

  it("lists only the student's MCP consents and revokes through the Appwrite Account API", async () => {
    const own = { ...validGrant, $id: "this-consent" };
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

  it("shows when editing is requested and sends only the two planner scopes through the browser SDK", async () => {
    call.mockResolvedValueOnce({ ...validGrant, scopes: [...validGrant.scopes, writeScope] }).mockResolvedValueOnce({ name: "Test AI client" });
    const grant = await loadGrant("test-grant", "test-student", resource);
    expect(grant.canWrite).toBe(true);
    const client = new Client().setEndpoint("https://auth.study.example/v1").setProject("test-project");
    const upstream = vi.fn().mockResolvedValue(Response.json({ redirectUrl: `${callback}?code=sample-code` }));
    vi.stubGlobal("fetch", upstream);
    call.mockImplementation(client.call.bind(client));
    try {
      await decideGrant(grant, true);
      const [url, init] = upstream.mock.calls[0];
      expect(String(url)).toBe("https://auth.study.example/v1/oauth2/test-project/approve");
      expect(JSON.parse(init.body)).toEqual({ grant_id: "test-grant", scope: `${scope} ${writeScope}` });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
