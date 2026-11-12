import "server-only";

import { appwriteServerFetch, AppwriteServerError } from "@/lib/appwrite-server";
import { readBearerToken, RequestSecurityError } from "@/lib/request-security";
import type { McpConfig } from "./config";
import { MCP_READ_SCOPE, MCP_WRITE_SCOPE } from "./shared";

const userIdPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

export function readMcpAccessToken(request: Request) {
  const token = readBearerToken(request);
  // Appwrite issues signed JWTs; don't spend an upstream request on malformed headers.
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new RequestSecurityError(401);
  return token;
}

export async function authorizeMcp(token: string, config: McpConfig) {
  const claims = await appwriteServerFetch<{
    active?: boolean;
    token_use?: string;
    iss?: string;
    aud?: string | string[];
    exp?: number;
    scope?: string;
    sub?: string;
  }>(`/oauth2/${encodeURIComponent(config.projectId)}/introspect`, {
    method: "POST",
    body: { token, token_type_hint: "access_token" },
    headers: { "X-Appwrite-Key": config.introspectionKey },
    redirect: "error",
  });
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.active !== true || claims.token_use !== "access_token" || claims.iss !== config.issuer
    || !audiences.includes(config.resource) || !Number.isSafeInteger(claims.exp) || claims.exp! <= Date.now() / 1000
    || typeof claims.sub !== "string" || !userIdPattern.test(claims.sub)) throw new RequestSecurityError(401);
  const scopes = typeof claims.scope === "string" ? claims.scope.split(/\s+/) : [];
  // The consent screen describes edit access as read and edit access.
  // An incremental OAuth grant can issue only the higher permission.
  const canWrite = scopes.includes(MCP_WRITE_SCOPE);
  if (!canWrite && (config.requiresWrite || !scopes.includes(MCP_READ_SCOPE))) throw new RequestSecurityError(403);
  return { userId: claims.sub, canWrite };
}

export type McpAccountAccess = Awaited<ReturnType<typeof authorizeMcp>>;

export async function readMcpAccount(userId: string) {
  let user;
  try {
    user = await appwriteServerFetch<{
      $id?: string;
      status?: boolean;
      emailVerification?: boolean;
      prefs?: Record<string, unknown>;
    }>(`/users/${encodeURIComponent(userId)}`, { redirect: "error" });
  } catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404) throw new RequestSecurityError(403);
    throw error;
  }
  if (user.$id !== userId || user.status !== true || user.emailVerification !== true) {
    throw new RequestSecurityError(403);
  }
  return { prefs: user.prefs };
}
