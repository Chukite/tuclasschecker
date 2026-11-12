export const MCP_PATH = "/api/mcp";
export const MCP_METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_PATH}`;
export const MCP_CONSENT_PATH = "/connect/ai";
export const MCP_READ_SCOPE = "tucc.schedule.read";
export const MCP_WRITE_SCOPE = "tucc.schedule.write";
export const MCP_SCOPES = [MCP_READ_SCOPE, MCP_WRITE_SCOPE] as const;
