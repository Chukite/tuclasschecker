import { getMcpConfig } from "@/lib/mcp/config";
import { MCP_SCOPES } from "@/lib/mcp/shared";

export function GET() {
  const config = getMcpConfig();
  const headers = { "Cache-Control": "no-store" };
  if (!config) return new Response(null, { status: 404, headers });
  return Response.json({
    resource: config.resource,
    resource_name: "TU Class Check",
    authorization_servers: [config.issuer],
    scopes_supported: MCP_SCOPES,
    bearer_methods_supported: ["header"],
  }, { headers });
}
