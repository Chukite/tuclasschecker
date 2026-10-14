import "server-only";

const GRAPHQL_ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
const MAX_RESPONSE_BYTES = 2_000_000;
const MAX_CALLS_PER_REQUEST = 10;
const MAX_CALL_TIMEOUT_MS = 8_000;
const OVERALL_TIMEOUT_MS = 20_000;

export type CloudflareErrorCategory =
  | "rate_limit"
  | "timeout"
  | "authentication"
  | "schema"
  | "upstream"
  | "request_budget";

export class CloudflareAnalyticsError extends Error {
  readonly category: CloudflareErrorCategory;
  readonly retryAfterSeconds: number | null;

  constructor(category: CloudflareErrorCategory, retryAfterSeconds: number | null = null) {
    super("Cloudflare analytics request failed.");
    this.name = "CloudflareAnalyticsError";
    this.category = category;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export type AnalyticsRequestBudget = {
  startedAt: number;
  calls: number;
};

export function createAnalyticsRequestBudget(): AnalyticsRequestBudget {
  return { startedAt: Date.now(), calls: 0 };
}

export type CloudflareGraphQLResult = {
  data: unknown;
  hasErrors: boolean;
};

function retryAfterSeconds(response: Response) {
  const value = Number(response.headers.get("retry-after"));
  return Number.isFinite(value) ? Math.min(60, Math.max(1, Math.ceil(value))) : null;
}

function classifyGraphQLError(value: unknown): CloudflareErrorCategory {
  const errors = Array.isArray(value) ? value : [];
  const descriptions = errors.map((item) => {
    if (!item || typeof item !== "object") return "";
    const record = item as { message?: unknown; extensions?: { code?: unknown } };
    return [
      typeof record.message === "string" ? record.message : "",
      typeof record.extensions?.code === "string" ? record.extensions.code : "",
    ].join(" ");
  }).join(" ").toLowerCase();

  if (/auth|permission|forbidden|unauthorized|token/.test(descriptions)) return "authentication";
  return "schema";
}

function timeoutSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

export async function cloudflareGraphQL(
  token: string,
  budget: AnalyticsRequestBudget,
  query: string,
  variables: Record<string, unknown>,
  options: { allowPartialData?: boolean } = {},
): Promise<CloudflareGraphQLResult> {
  let lastError: CloudflareAnalyticsError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remainingOverallMs = OVERALL_TIMEOUT_MS - (Date.now() - budget.startedAt);
    if (remainingOverallMs <= 0) throw new CloudflareAnalyticsError("timeout");
    if (budget.calls >= MAX_CALLS_PER_REQUEST) throw new CloudflareAnalyticsError("request_budget");

    budget.calls += 1;
    const timeout = timeoutSignal(Math.max(1, Math.min(MAX_CALL_TIMEOUT_MS, remainingOverallMs)));
    try {
      const response = await fetch(GRAPHQL_ENDPOINT, {
        method: "POST",
        cache: "no-store",
        signal: timeout.signal,
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query, variables }),
      });

      if (response.status === 429) {
        throw new CloudflareAnalyticsError("rate_limit", retryAfterSeconds(response));
      }
      if (response.status === 401 || response.status === 403) {
        throw new CloudflareAnalyticsError("authentication");
      }
      if (response.status >= 500) throw new CloudflareAnalyticsError("upstream");
      if (!response.ok) throw new CloudflareAnalyticsError("schema");

      const declaredLength = Number(response.headers.get("content-length") || 0);
      if (declaredLength > MAX_RESPONSE_BYTES) throw new CloudflareAnalyticsError("upstream");
      const bodyText = await response.text();
      if (new TextEncoder().encode(bodyText).byteLength > MAX_RESPONSE_BYTES) {
        throw new CloudflareAnalyticsError("upstream");
      }

      let payload: { data?: unknown; errors?: unknown };
      try {
        payload = JSON.parse(bodyText) as { data?: unknown; errors?: unknown };
      } catch {
        throw new CloudflareAnalyticsError("upstream");
      }

      const hasErrors = Array.isArray(payload.errors) && payload.errors.length > 0;
      if (hasErrors && !(options.allowPartialData && payload.data)) {
        throw new CloudflareAnalyticsError(classifyGraphQLError(payload.errors));
      }
      if (!payload.data || typeof payload.data !== "object") {
        throw new CloudflareAnalyticsError(hasErrors ? classifyGraphQLError(payload.errors) : "upstream");
      }
      return { data: payload.data, hasErrors };
    } catch (error) {
      if (error instanceof CloudflareAnalyticsError) {
        lastError = error;
        if (error.category === "rate_limit" || error.category === "authentication" || error.category === "schema") {
          throw error;
        }
      } else if (timeout.signal.aborted) {
        lastError = new CloudflareAnalyticsError("timeout");
      } else {
        lastError = new CloudflareAnalyticsError("upstream");
      }
    } finally {
      timeout.clear();
    }
  }

  throw lastError || new CloudflareAnalyticsError("upstream");
}
