import "server-only";

import { devEditResource, MCP_DEV_HOST, MCP_EDIT_METADATA_PATH, MCP_METADATA_PATH, MCP_PATH, MCP_READ_SCOPE, MCP_SCOPES, MCP_WRITE_SCOPE } from "./shared";

export type McpMode = "standard" | "edit";

export function getMcpConfig(mode: McpMode = "standard") {
  const { TUCC_MCP_URL, TUCC_MCP_ISSUER, TUCC_MCP_INTROSPECTION_KEY, APPWRITE_PROJECT_ID } = process.env;
  if (!TUCC_MCP_URL || !TUCC_MCP_ISSUER || !TUCC_MCP_INTROSPECTION_KEY
    || !APPWRITE_PROJECT_ID || !/^[\w.-]{1,36}$/.test(APPWRITE_PROJECT_ID)) return null;
  try {
    const standardResource = new URL(TUCC_MCP_URL);
    const issuer = new URL(TUCC_MCP_ISSUER);
    const local = process.env.NODE_ENV !== "production" && standardResource.protocol === "http:"
      && ["localhost", "127.0.0.1", "[::1]"].includes(standardResource.hostname);
    if ((!local && standardResource.protocol !== "https:") || standardResource.pathname !== MCP_PATH
      || issuer.protocol !== "https:" || !issuer.pathname.endsWith(`/oauth2/${APPWRITE_PROJECT_ID}`)
      || [standardResource, issuer].some((url) => url.username || url.password || url.search || url.hash)
      || standardResource.href !== TUCC_MCP_URL || issuer.href !== TUCC_MCP_ISSUER) return null;
    const requiresWrite = mode === "edit";
    const resource = requiresWrite ? devEditResource(standardResource) : standardResource;
    if (!resource) return null;
    return {
      resource: resource.href,
      origin: resource.origin,
      issuer: issuer.href,
      metadata: new URL(requiresWrite ? MCP_EDIT_METADATA_PATH : MCP_METADATA_PATH, resource).href,
      resourceName: requiresWrite ? "TU Class Check Dev Edit" : "TU Class Check",
      requiresWrite,
      supportedScopes: requiresWrite ? [MCP_WRITE_SCOPE] : MCP_SCOPES,
      connectionScopes: requiresWrite ? [MCP_WRITE_SCOPE] : resource.host === MCP_DEV_HOST ? MCP_SCOPES : [MCP_READ_SCOPE],
      projectId: APPWRITE_PROJECT_ID,
      introspectionKey: TUCC_MCP_INTROSPECTION_KEY,
    };
  } catch { return null; }
}

export type McpConfig = NonNullable<ReturnType<typeof getMcpConfig>>;

export function mcpResourceMetadata(mode: McpMode) {
  const config = getMcpConfig(mode);
  const headers = { "Cache-Control": "no-store" };
  if (!config) return new Response(null, { status: 404, headers });
  return Response.json({
    resource: config.resource,
    resource_name: config.resourceName,
    authorization_servers: [config.issuer],
    scopes_supported: config.supportedScopes,
    bearer_methods_supported: ["header"],
  }, { headers });
}
