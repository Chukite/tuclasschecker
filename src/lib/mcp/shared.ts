export const MCP_PATH = "/api/mcp";
export const MCP_DEV_HOST = "tuclasscheck-mcp-dev.vercel.app";
export const MCP_EDIT_PATH = `${MCP_PATH}/edit`;
const MCP_METADATA_PREFIX = "/.well-known/oauth-protected-resource";
export const MCP_METADATA_PATH = `${MCP_METADATA_PREFIX}${MCP_PATH}`;
export const MCP_EDIT_METADATA_PATH = `${MCP_METADATA_PREFIX}${MCP_EDIT_PATH}`;
export const MCP_CONSENT_PATH = "/connect/ai";
export const MCP_CONSENT_API_PATH = "/api/mcp/consent";
export const MCP_READ_SCOPE = "tucc.schedule.read";
export const MCP_WRITE_SCOPE = "tucc.schedule.write";
export const MCP_SCOPES = [MCP_READ_SCOPE, MCP_WRITE_SCOPE] as const;

export function devEditResource(resource: URL) {
  return resource.origin === `https://${MCP_DEV_HOST}` ? new URL(MCP_EDIT_PATH, resource) : null;
}

export const appwriteOAuthId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

export function plannerScopes(scopes: unknown) {
  return Array.isArray(scopes) ? MCP_SCOPES.filter((scope) => scopes.includes(scope)) : [];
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

export type ConnectionGrant = {
  grantId: string;
  userId: string;
  redirectUri: string;
  destination: string;
  name: string;
  canWrite: boolean;
};
