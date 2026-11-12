// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetApiRateLimitsForTests } from "@/lib/api-rate-limit";
import { POST } from "./route";

const endpoint = "https://auth.example/v1";
const project = "example-project";
const issuer = `${endpoint}/oauth2/${project}`;
const resource = "https://mcp.study.example/api/mcp";
const site = "https://dev.study.example";
const jwt = "verified-account-jwt";
const owner = "student-one";
const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
const readScope = "tucc.schedule.read";
const writeScope = "tucc.schedule.write";
const key = "server-test-key";
const baseGrant = { $id: "test-grant", appId: "test-app", userId: owner, redirectUri: callback,
  scopes: ["openid", "email", readScope], resources: [resource] };

const provider = vi.fn();
let grant: typeof baseGrant & { expire?: string };

function request(action: string, headers: Record<string, string> = {}, body: Record<string, unknown> = {}) {
  return new Request(`${site}/api/mcp/consent`, {
    method: "POST",
    headers: { authorization: `Bearer ${jwt}`, "x-consent-owner": owner, "content-type": "application/json", origin: site, ...headers },
    body: JSON.stringify({ grantId: "test-grant", action, ...body }),
  });
}

beforeEach(() => {
  resetApiRateLimitsForTests();
  for (const [name, value] of Object.entries({
    APPWRITE_ENDPOINT: endpoint, APPWRITE_PROJECT_ID: project, APPWRITE_DATABASE_ID: "db", APPWRITE_API_KEY: key,
    TUCC_MCP_URL: resource, TUCC_MCP_ISSUER: issuer, TUCC_MCP_INTROSPECTION_KEY: "introspection-test-key",
  })) vi.stubEnv(name, value);
  grant = { ...baseGrant };
  provider.mockReset().mockImplementation((input: URL | string, init?: RequestInit) => {
    const path = new URL(input).pathname;
    const h = new Headers(init?.headers);
    expect(h.get("x-appwrite-project")).toBe(project);
    expect(h.has("cookie")).toBe(false);
    if (path === "/v1/account") return Response.json({ $id: owner, email: "student@example.com", emailVerification: true, status: true });
    if (path === `/v1/oauth2/${project}/grants/test-grant`) {
      if (h.get("x-appwrite-key") === key) return Response.json(grant);
      expect(h.get("x-appwrite-jwt")).toBe(jwt);
      return grant.userId === owner ? Response.json(grant) : Response.json({}, { status: 404 });
    }
    expect(h.get("x-appwrite-jwt")).toBe(jwt);
    expect(h.has("x-appwrite-key")).toBe(false);
    if (path === "/v1/apps/test-app") return Response.json({ name: "ChatGPT" });
    if (path === `/v1/oauth2/${project}/approve`) return Response.json({ redirectUrl: `${callback}?code=test-code` });
    throw new Error("Unexpected provider call");
  });
  vi.stubGlobal("fetch", provider);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("browser OAuth consent route", () => {
  it("reviews a valid ChatGPT grant using only the verified user's JWT", async () => {
    const response = await POST(request("review"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    await expect(response.json()).resolves.toEqual({
      grant: { grantId: "test-grant", userId: owner, redirectUri: callback, destination: "chatgpt.com", name: "ChatGPT", canWrite: false },
    });
    expect(provider.mock.calls).toHaveLength(3);
    expect(provider.mock.calls.every(([, init]) => !new Headers(init.headers).has("x-appwrite-key"))).toBe(true);
  });

  it.each([[[readScope], false], [[writeScope], true], [[readScope, writeScope], true]] as const)(
    "approves only the requested planner scopes %s",
    async (scopes, canWrite) => {
      grant.scopes = ["openid", "email", ...scopes];
      await expect((await POST(request("review"))).json()).resolves.toMatchObject({ grant: { canWrite } });
      const response = await POST(request("approve"));
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ redirectUrl: `${callback}?code=test-code` });
      expect(JSON.parse(provider.mock.calls.at(-1)![1].body)).toEqual({ grant_id: "test-grant", scope: scopes.join(" ") });
    },
  );

  it("diagnoses another account's live grant without returning details or approving it", async () => {
    grant.userId = "different-account";
    const response = await POST(request("approve"));
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ code: "account-mismatch" });
    expect(provider.mock.calls.some(([url]) => String(url).endsWith("/approve"))).toBe(false);
  });

  it("requires edit consent for the edit-only resource and approves its exact edit scope", async () => {
    const dev = "https://tuclasscheck-mcp-dev.vercel.app/api/mcp";
    vi.stubEnv("TUCC_MCP_URL", dev);
    grant.resources = [`${dev}/edit`];
    const readOnly = await POST(request("approve"));
    expect(readOnly.status).toBe(403);
    await expect(readOnly.json()).resolves.toEqual({ code: "edit-scope-required" });
    expect(provider.mock.calls.some(([url]) => String(url).endsWith("/approve"))).toBe(false);

    grant.scopes = ["openid", "email", writeScope];
    await expect((await POST(request("review"))).json()).resolves.toMatchObject({ grant: { canWrite: true } });
    expect((await POST(request("approve"))).status).toBe(200);
    expect(JSON.parse(provider.mock.calls.at(-1)![1].body)).toEqual({ grant_id: "test-grant", scope: writeScope });
  });

  it("rejects stale grants and grants for another resource", async () => {
    grant.expire = "2000-01-01T00:00:00Z";
    expect((await POST(request("review"))).status).toBe(404);
    grant = { ...baseGrant, resources: ["https://other.example/api/mcp"] };
    expect((await POST(request("approve"))).status).toBe(404);
    expect(provider.mock.calls.some(([url]) => String(url).endsWith("/approve"))).toBe(false);
  });

  it("rejects cross-origin and caller-supplied scope changes before using any credentials", async () => {
    expect((await POST(request("approve", { origin: "https://foreign.example" }))).status).toBe(403);
    expect((await POST(request("approve", {}, { scope: writeScope }))).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });
});
