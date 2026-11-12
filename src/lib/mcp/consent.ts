import { Query } from "appwrite";
import { appwriteClient, createUserJwt } from "@/lib/appwrite";
import { appwriteOAuthId, callbackUrl, devEditResource, MCP_CONSENT_API_PATH, MCP_WRITE_SCOPE, plannerScopes, validatedCallback, type ConnectionGrant } from "./shared";

export type { ConnectionGrant } from "./shared";

export class ConnectionRequestUnavailable extends Error {
  constructor(message: string, readonly reason: "unavailable" | "account-mismatch" | "edit-scope-required" = "unavailable") { super(message); }
}

// The current Web SDK predates the OAuth server methods. Reuse its cookie and
// fallback session handling while calling the documented Appwrite routes.
function request<T>(method: "get" | "post" | "delete", path: string, payload?: Record<string, unknown>): Promise<T> {
  const { endpoint, project } = appwriteClient.config;
  return appwriteClient.call(method, new URL(endpoint + path), {
    "X-Appwrite-Project": project,
    // The Web SDK checks the lowercase key before serializing the JSON body.
    "content-type": "application/json",
    accept: "application/json",
  }, payload);
}

function oauthPath(path: string) {
  return `/oauth2/${encodeURIComponent(appwriteClient.config.project)}${path}`;
}

export async function resumeAuthorization(params: URLSearchParams, resource: string) {
  const clientId = params.get("client_id");
  const redirect = params.get("redirect_uri");
  const challenge = params.get("code_challenge");
  const scope = params.get("scope");
  const state = params.get("state");
  const resources = [...params.getAll("resource"), ...params.getAll("resource[]")];
  const requested = resources[0];
  const editResource = devEditResource(new URL(resource))?.href;
  if (!clientId || clientId.length > 1024 || !redirect || !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)
    || params.get("response_type") !== "code" || params.get("code_challenge_method") !== "S256"
    || resources.length !== 1 || (requested !== resource && requested !== editResource)
    || (state?.length ?? 0) > 1024 || !scope || scope.length > 512) {
    throw new ConnectionRequestUnavailable("Invalid OAuth request.");
  }
  const scopes = plannerScopes(scope.split(/\s+/));
  if (requested === editResource && !scopes.includes(MCP_WRITE_SCOPE)) {
    throw new ConnectionRequestUnavailable("Edit permission is required.", "edit-scope-required");
  }
  if (!scopes.length) throw new ConnectionRequestUnavailable("Invalid OAuth request.");
  callbackUrl(redirect);
  const nonce = params.get("nonce");
  const prompt = params.get("prompt");
  const result = await request<{ grantId?: string; redirectUrl?: string }>("post", oauthPath("/authorize"), {
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "code",
    code_challenge: challenge,
    code_challenge_method: "S256",
    resource: [requested],
    scope,
    ...(state ? { state } : {}),
    ...(nonce && nonce.length <= 1024 ? { nonce } : {}),
    ...(prompt && prompt.length <= 32 ? { prompt } : {}),
  });
  if (result.grantId && appwriteOAuthId.test(result.grantId)) return { grantId: result.grantId };
  return { redirectUrl: validatedCallback(result.redirectUrl, redirect) };
}

async function clientName(appId: string) {
  if (!appwriteOAuthId.test(appId)) return null;
  try {
    const app = await request<{ name?: string }>("get", `/apps/${encodeURIComponent(appId)}`);
    return typeof app.name === "string" ? app.name.trim().slice(0, 80) || null : null;
  } catch { return null; }
}

function allowsMcp(record: { userId: string; scopes: string[]; resources: string[] }, userId: string, resources: string[]) {
  return record.userId === userId && plannerScopes(record.scopes).length > 0
    && Array.isArray(record.resources) && record.resources.some((resource) => resources.includes(resource));
}

async function grantRequest(grantId: string, userId: string, action: "review" | "approve" | "reject") {
  if (!appwriteOAuthId.test(grantId)) throw new ConnectionRequestUnavailable("Invalid grant.");
  const { jwt } = await createUserJwt();
  const response = await fetch(MCP_CONSENT_API_PATH, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${jwt}`, "X-Consent-Owner": userId, "Content-Type": "application/json" },
    body: JSON.stringify({ grantId, action }),
  });
  const result = await response.json() as { grant?: ConnectionGrant; redirectUrl?: string; code?: string };
  if (!response.ok) {
    if (result.code === "account-mismatch" || result.code === "account-changed") {
      throw new ConnectionRequestUnavailable("The grant is for a different account.", "account-mismatch");
    }
    if (result.code === "edit-scope-required") {
      throw new ConnectionRequestUnavailable("Edit permission is required.", "edit-scope-required");
    }
    if (result.code === "grant-unavailable") throw new ConnectionRequestUnavailable("The grant is no longer available.");
    throw new Error("Could not load the OAuth request.");
  }
  return result;
}

export async function loadGrant(grantId: string, userId: string): Promise<ConnectionGrant> {
  const { grant } = await grantRequest(grantId, userId, "review");
  if (!grant || grant.grantId !== grantId || grant.userId !== userId) throw new ConnectionRequestUnavailable("Invalid grant.");
  return grant;
}

export async function decideGrant(grant: ConnectionGrant, allow: boolean) {
  const result = await grantRequest(grant.grantId, grant.userId, allow ? "approve" : "reject");
  return validatedCallback(result.redirectUrl, grant.redirectUri);
}

export async function listConnections(userId: string, resource: string) {
  const result = await request<{
    consents: { $id: string; userId: string; appId: string; cimdUrl?: string; scopes: string[]; resources: string[] }[];
  }>("get", "/account/consents", { queries: [Query.limit(100)], total: false });
  const editResource = devEditResource(new URL(resource));
  const resources = editResource ? [resource, editResource.href] : [resource];
  const matches = result.consents.filter((record) => appwriteOAuthId.test(record.$id) && allowsMcp(record, userId, resources)).slice(0, 10);
  return Promise.all(matches.map(async (record) => ({
    id: record.$id, name: await clientName(record.appId) ?? (record.cimdUrl || record.appId).slice(0, 80),
    canWrite: record.scopes.includes(MCP_WRITE_SCOPE),
  })));
}

export async function disconnectConnection(consentId: string) {
  if (!appwriteOAuthId.test(consentId)) throw new Error("Invalid connection.");
  await request("delete", `/account/consents/${encodeURIComponent(consentId)}`);
}
