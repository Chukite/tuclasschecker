import "server-only";

import { MCP_DEV_HOST, MCP_METADATA_PATH, MCP_PATH, MCP_READ_SCOPE, MCP_SCOPES } from "./shared";

export function getMcpConfig() {
  const { TUCC_MCP_URL, TUCC_MCP_ISSUER, TUCC_MCP_INTROSPECTION_KEY, APPWRITE_PROJECT_ID } = process.env;
  if (!TUCC_MCP_URL || !TUCC_MCP_ISSUER || !TUCC_MCP_INTROSPECTION_KEY
    || !APPWRITE_PROJECT_ID || !/^[\w.-]{1,36}$/.test(APPWRITE_PROJECT_ID)) return null;
  try {
    const resource = new URL(TUCC_MCP_URL);
    const issuer = new URL(TUCC_MCP_ISSUER);
    const local = process.env.NODE_ENV !== "production" && resource.protocol === "http:"
      && ["localhost", "127.0.0.1", "[::1]"].includes(resource.hostname);
    if ((!local && resource.protocol !== "https:") || resource.pathname !== MCP_PATH
      || issuer.protocol !== "https:" || !issuer.pathname.endsWith(`/oauth2/${APPWRITE_PROJECT_ID}`)
      || [resource, issuer].some((url) => url.username || url.password || url.search || url.hash)
      || resource.href !== TUCC_MCP_URL || issuer.href !== TUCC_MCP_ISSUER) return null;
    return {
      resource: resource.href,
      origin: resource.origin,
      issuer: issuer.href,
      metadata: new URL(MCP_METADATA_PATH, resource).href,
      // Dev is the schedule editing integration. Clients such as ChatGPT can
      // use the first HTTP challenge to decide which permissions to request.
      connectionScopes: resource.host === MCP_DEV_HOST ? MCP_SCOPES : [MCP_READ_SCOPE],
      projectId: APPWRITE_PROJECT_ID,
      introspectionKey: TUCC_MCP_INTROSPECTION_KEY,
    };
  } catch { return null; }
}

export type McpConfig = NonNullable<ReturnType<typeof getMcpConfig>>;
