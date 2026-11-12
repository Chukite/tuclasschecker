import "server-only";

import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { authorizeMcp, readMcpAccessToken } from "@/lib/mcp/auth";
import { getMcpConfig, type McpConfig, type McpMode } from "@/lib/mcp/config";
import { createAdvisorServer } from "@/lib/mcp/server";
import { readRequestJson, RequestSecurityError } from "@/lib/request-security";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function allowedOrigin(request: Request, config: McpConfig) {
  const origin = request.headers.get("origin");
  // Next receives the public request URL behind its hosting proxy. Only trust
  // the configured origin, including on loopback (DNS rebinding protection).
  return (origin === null || origin === config.origin)
    && (!config.origin.startsWith("http:") || new URL(request.url).origin === config.origin);
}

function failure(status: number, config?: McpConfig) {
  const responseHeaders = new Headers(headers);
  if (config && (status === 401 || status === 403)) responseHeaders.set(
    "WWW-Authenticate",
    `Bearer resource_metadata="${config.metadata}", scope="${config.connectionScopes.join(" ")}", error="${status === 401 ? "invalid_token" : "insufficient_scope"}"`,
  );
  if (status === 429) responseHeaders.set("Retry-After", "60");
  return Response.json({
    jsonrpc: "2.0", id: null,
    error: {
      code: status === 400 ? -32700 : -32000,
      message: ({
        400: "Invalid MCP request.", 401: "OAuth access token required.",
        403: "Access denied.", 404: "Not found.", 408: "Request timed out.",
        413: "Request too large.", 415: "JSON content type required.",
        429: "Request limit reached.",
      } as Record<number, string>)[status] ?? "TU Class Check is temporarily unavailable.",
    },
  }, {
    status,
    headers: responseHeaders,
  });
}

export function mcpGet(request: Request, mode: McpMode) {
  const config = getMcpConfig(mode);
  if (!config) return failure(404);
  if (!allowedOrigin(request, config)) return failure(403);
  // Stateless JSON responses do not need an SSE channel or a session teardown.
  return new Response(null, { status: 405, headers: { ...headers, Allow: "POST" } });
}

export async function mcpPost(request: Request, mode: McpMode) {
  const config = getMcpConfig(mode);
  if (!config) return failure(404);
  if (!allowedOrigin(request, config)) return failure(403);
  try {
    const token = readMcpAccessToken(request);
    const message = await readRequestJson(request, 32_768);
    if (!message || typeof message !== "object" || Array.isArray(message)) throw new RequestSecurityError(400);
    await enforceRequestRateLimit(request, "mcp-http", 60, 180);
    const access = await authorizeMcp(token, config);
    const server = createAdvisorServer(access, config.metadata, config.requiresWrite);
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    try {
      await server.connect(transport);
      const response = await transport.handleRequest(request, { parsedBody: message });
      for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      return response;
    } finally { await server.close(); }
  } catch (error) {
    return failure(error instanceof RequestSecurityError ? error.status : 503, config);
  }
}
