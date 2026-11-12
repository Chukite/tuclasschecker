import { AppwriteException, Query } from "appwrite";
import { appwriteClient } from "@/lib/appwrite";
import { MCP_SCOPES, MCP_WRITE_SCOPE } from "./shared";

const appwriteId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

export class ConnectionRequestUnavailable extends Error {}

function plannerScopes(scopes: unknown) {
  return Array.isArray(scopes) ? MCP_SCOPES.filter((scope) => scopes.includes(scope)) : [];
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

export function callbackUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 4096) throw new Error("Invalid callback.");
  const url = new URL(value);
  if (url.username || url.password || url.hash || (url.protocol !== "https:"
    && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("Invalid callback.");
  }
  return url;
}

export function validatedCallback(value: unknown, expected: string) {
  const url = callbackUrl(value);
  const registered = callbackUrl(expected);
  if (url.origin !== registered.origin || url.pathname !== registered.pathname
    || (!url.searchParams.has("code") && !url.searchParams.has("error"))) throw new Error("Invalid callback.");
  return url.href;
}

export async function resumeAuthorization(params: URLSearchParams, resource: string) {
  const clientId = params.get("client_id");
  const redirect = params.get("redirect_uri");
  const challenge = params.get("code_challenge");
  const scope = params.get("scope");
  const state = params.get("state");
  const resources = [...params.getAll("resource"), ...params.getAll("resource[]")];
  if (!clientId || clientId.length > 1024 || !redirect || !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)
    || params.get("response_type") !== "code" || params.get("code_challenge_method") !== "S256"
    || resources.length !== 1 || resources[0] !== resource || (state?.length ?? 0) > 1024
    || !scope || scope.length > 512 || !plannerScopes(scope.split(/\s+/)).length) {
    throw new ConnectionRequestUnavailable("Invalid OAuth request.");
  }
  callbackUrl(redirect);
  const nonce = params.get("nonce");
  const prompt = params.get("prompt");
  const result = await request<{ grantId?: string; redirectUrl?: string }>("post", oauthPath("/authorize"), {
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "code",
    code_challenge: challenge,
    code_challenge_method: "S256",
    resource: [resource],
    scope,
    ...(state ? { state } : {}),
    ...(nonce && nonce.length <= 1024 ? { nonce } : {}),
    ...(prompt && prompt.length <= 32 ? { prompt } : {}),
  });
  if (result.grantId && appwriteId.test(result.grantId)) return { grantId: result.grantId };
  return { redirectUrl: validatedCallback(result.redirectUrl, redirect) };
}

async function clientName(appId: string) {
  if (!appwriteId.test(appId)) return null;
  try {
    const app = await request<{ name?: string }>("get", `/apps/${encodeURIComponent(appId)}`);
    return typeof app.name === "string" ? app.name.trim().slice(0, 80) || null : null;
  } catch { return null; }
}

function allowsMcp(record: { userId: string; scopes: string[]; resources: string[] }, userId: string, resource: string) {
  return record.userId === userId && plannerScopes(record.scopes).length > 0
    && Array.isArray(record.resources) && record.resources.includes(resource);
}

export async function loadGrant(grantId: string, userId: string, resource: string) {
  if (!appwriteId.test(grantId)) throw new ConnectionRequestUnavailable("Invalid grant.");
  const grant = await request<{
    $id: string; userId: string; appId: string; scopes: string[]; resources: string[]; redirectUri: string;
  }>("get", oauthPath(`/grants/${encodeURIComponent(grantId)}`)).catch((error: unknown) => {
    if (error instanceof AppwriteException && [401, 403, 404, 410].includes(error.code)) {
      throw new ConnectionRequestUnavailable("The grant is not available for this account.");
    }
    throw error;
  });
  if (grant.$id !== grantId || !allowsMcp(grant, userId, resource) || grant.resources.length !== 1) {
    throw new ConnectionRequestUnavailable("Invalid grant.");
  }
  const url = callbackUrl(grant.redirectUri);
  const scopes = plannerScopes(grant.scopes);
  return {
    grantId, userId,
    redirectUri: grant.redirectUri,
    destination: url.host,
    name: await clientName(grant.appId) ?? url.host,
    scopes,
    canWrite: scopes.includes(MCP_WRITE_SCOPE),
  };
}

export type ConnectionGrant = Awaited<ReturnType<typeof loadGrant>>;

export async function decideGrant(grant: ConnectionGrant, allow: boolean) {
  const result = await request<{ redirectUrl?: string }>("post", oauthPath(allow ? "/approve" : "/reject"), {
    grant_id: grant.grantId,
    // Approve only the planner permissions actually present in this grant.
    ...(allow ? { scope: grant.scopes.join(" ") } : {}),
  });
  return validatedCallback(result.redirectUrl, grant.redirectUri);
}

export async function listConnections(userId: string, resource: string) {
  const result = await request<{
    consents: { $id: string; userId: string; appId: string; cimdUrl?: string; scopes: string[]; resources: string[] }[];
  }>("get", "/account/consents", { queries: [Query.limit(100)], total: false });
  const matches = result.consents.filter((record) => appwriteId.test(record.$id) && allowsMcp(record, userId, resource)).slice(0, 10);
  return Promise.all(matches.map(async (record) => ({
    id: record.$id, name: await clientName(record.appId) ?? (record.cimdUrl || record.appId).slice(0, 80),
    canWrite: record.scopes.includes(MCP_WRITE_SCOPE),
  })));
}

export async function disconnectConnection(consentId: string) {
  if (!appwriteId.test(consentId)) throw new Error("Invalid connection.");
  await request("delete", `/account/consents/${encodeURIComponent(consentId)}`);
}
