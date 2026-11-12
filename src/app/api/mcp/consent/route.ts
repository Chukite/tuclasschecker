import { consumeRateLimit, enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { AppwriteServerError, appwriteServerFetch } from "@/lib/appwrite-server";
import { getMcpConfig, type McpConfig } from "@/lib/mcp/config";
import { appwriteOAuthId, callbackUrl, MCP_WRITE_SCOPE, plannerScopes, validatedCallback, type ConnectionGrant } from "@/lib/mcp/shared";
import { readBearerToken, readLimitedText, readRequestJson, requireSameOrigin, RequestSecurityError } from "@/lib/request-security";
import { requireVerifiedUser } from "@/lib/user-auth";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const json = (data: Record<string, unknown>, status = 200) => Response.json(data, { status, headers });

type Grant = {
  $id: string; appId: string; userId: string; scopes: string[]; resources: string[]; redirectUri: string; expire?: string;
};

async function requestAsUser<T>(url: string, projectId: string, jwt: string, body?: object) {
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "X-Appwrite-Project": projectId, "X-Appwrite-JWT": jwt, Accept: "application/json", "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new AppwriteServerError(response.status);
  return JSON.parse(await readLimitedText(response.body, 32_768)) as T;
}

function grantTarget(grant: Grant, grantId: string, configs: McpConfig[]) {
  if (grant.$id !== grantId || !Array.isArray(grant.resources) || grant.resources.length !== 1
    || (typeof grant.expire === "string" && Date.parse(grant.expire) <= Date.now())) return undefined;
  return configs.find((config) => config.resource === grant.resources[0]);
}

function grantUnavailable(error: unknown) {
  return error instanceof AppwriteServerError && [401, 403, 404, 410].includes(error.status);
}

export async function POST(request: Request) {
  const config = getMcpConfig();
  if (!config || new URL(request.url).origin === config.origin) return json({ code: "not-found" }, 404);
  const editConfig = getMcpConfig("edit");
  const configs = editConfig ? [config, editConfig] : [config];
  try {
    requireSameOrigin(request);
    const jwt = readBearerToken(request);
    const body = await readRequestJson(request, 1024);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new RequestSecurityError(400);
    const { grantId, action } = body as Record<string, unknown>;
    if (Object.keys(body).length !== 2 || typeof grantId !== "string" || !appwriteOAuthId.test(grantId)
      || (action !== "review" && action !== "approve" && action !== "reject")) throw new RequestSecurityError(400);
    await enforceRequestRateLimit(request, "mcp-consent", 30, 600);
    const user = await requireVerifiedUser(jwt);
    if (request.headers.get("x-consent-owner") !== user.$id) return json({ code: "account-changed" }, 403);
    if (!await consumeRateLimit("mcp-consent-user", user.$id, 20, 60_000)) throw new RequestSecurityError(429);

    const grantPath = `/grants/${encodeURIComponent(grantId)}`;
    let grant: Grant;
    try {
      grant = await requestAsUser<Grant>(config.issuer + grantPath, config.projectId, jwt);
    } catch (error) {
      if (!grantUnavailable(error)) throw error;
      // Appwrite deliberately hides grants belonging to another account from
      // user-scoped requests. Distinguish that case without returning its data.
      const hidden = await appwriteServerFetch<Grant>(`/oauth2/${encodeURIComponent(config.projectId)}${grantPath}`, {
        redirect: "error",
      }).catch(() => null);
      if (hidden && grantTarget(hidden, grantId, configs) && plannerScopes(hidden.scopes).length && hidden.userId !== user.$id) {
        return json({ code: "account-mismatch" }, 403);
      }
      return json({ code: "grant-unavailable" }, 404);
    }
    const target = grantTarget(grant, grantId, configs);
    if (!target) return json({ code: "grant-unavailable" }, 404);
    if (grant.userId !== user.$id) return json({ code: "account-mismatch" }, 403);
    const scopes = plannerScopes(grant.scopes);
    const canWrite = scopes.includes(MCP_WRITE_SCOPE);
    if (target.requiresWrite && !canWrite) return json({ code: "edit-scope-required" }, 403);
    if (!scopes.length) return json({ code: "grant-unavailable" }, 404);
    const url = callbackUrl(grant.redirectUri);

    if (action === "review") {
      let name = url.host;
      if (typeof grant.appId === "string" && appwriteOAuthId.test(grant.appId)) {
        const app = await requestAsUser<{ name?: string }>(
          new URL(`../../apps/${encodeURIComponent(grant.appId)}`, `${config.issuer}/`).href, config.projectId, jwt,
        ).catch(() => null);
        if (typeof app?.name === "string") name = app.name.trim().slice(0, 80) || name;
      }
      const reviewed: ConnectionGrant = { grantId, userId: user.$id, redirectUri: url.href, destination: url.host, name, canWrite };
      return json({ grant: reviewed });
    }

    const result = await requestAsUser<{ redirectUrl?: string }>(`${config.issuer}/${action}`, config.projectId, jwt, {
      grant_id: grantId, ...(action === "approve" ? { scope: scopes.join(" ") } : {}),
    });
    return json({ redirectUrl: validatedCallback(result.redirectUrl, grant.redirectUri) });
  } catch (error) {
    if (grantUnavailable(error)) return json({ code: "grant-unavailable" }, 404);
    return json({ code: "request-failed" }, error instanceof RequestSecurityError ? error.status : 503);
  }
}
