export type GoogleOAuthResult =
  | "google-link-failure"
  | "google-link-success"
  | "google-login-failure"
  | "google-login-success";

export type GoogleOAuthErrorKind =
  | "account-conflict"
  | "blocked"
  | "capacity"
  | "configuration"
  | "denied"
  | "invalid-provider-response"
  | "provider"
  | "rate-limit"
  | "unknown";

export type GoogleOAuthCallback = {
  result: GoogleOAuthResult;
  error: GoogleOAuthErrorKind | null;
};

const GOOGLE_OAUTH_ERROR_KINDS = new Set<GoogleOAuthErrorKind>([
  "account-conflict",
  "blocked",
  "capacity",
  "configuration",
  "denied",
  "invalid-provider-response",
  "provider",
  "rate-limit",
  "unknown",
]);

const GOOGLE_OAUTH_RESULTS = new Set<GoogleOAuthResult>([
  "google-link-failure",
  "google-link-success",
  "google-login-failure",
  "google-login-success",
]);

export function isGoogleOAuthResult(value: unknown): value is GoogleOAuthResult {
  return typeof value === "string" && GOOGLE_OAUTH_RESULTS.has(value as GoogleOAuthResult);
}

function isGoogleOAuthErrorKind(value: unknown): value is GoogleOAuthErrorKind {
  return typeof value === "string"
    && GOOGLE_OAUTH_ERROR_KINDS.has(value as GoogleOAuthErrorKind);
}

const PROVIDER_ERROR_PARAMETERS = [
  "authuser",
  "code",
  "error",
  "error_code",
  "error_description",
  "error_subtype",
  "error_type",
  "error_uri",
  "oauth_error",
  "prompt",
  "scope",
  "state",
];

const ACCOUNT_CONFLICT_TYPES = new Set([
  "user_already_exists",
  "user_email_already_exists",
  "user_identity_already_exists",
  "user_phone_already_exists",
]);

const CONFIGURATION_ERROR_TYPES = new Set([
  "general_service_disabled",
  "general_unknown_origin",
  "invalid_client",
  "invalid_request",
  "invalid_scope",
  "platform_not_found",
  "project_invalid_failure_url",
  "project_invalid_success_url",
  "project_not_found",
  "project_provider_disabled",
  "project_provider_unsupported",
  "project_unknown",
  "router_host_not_found",
  "unauthorized_client",
  "unsupported_response_type",
  "user_auth_method_unsupported",
  "user_oauth2_bad_request",
]);

const DENIED_ERROR_TYPES = new Set([
  "access_denied",
  "account_selection_required",
  "consent_required",
  "interaction_required",
  "login_required",
  "user_oauth2_unauthorized",
]);

type OAuthErrorDetails = {
  code: number | null;
  type: string;
};

function safeErrorType(value: unknown) {
  return typeof value === "string" && /^[a-z0-9_-]{1,100}$/i.test(value)
    ? value.toLowerCase()
    : "";
}

function safeErrorCode(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 599 ? parsed : null;
}

function readOAuthError(url: URL): OAuthErrorDetails {
  const rawError = url.searchParams.get("error") ?? "";
  let type = safeErrorType(url.searchParams.get("error_type"));
  let code = safeErrorCode(url.searchParams.get("error_code"));

  // Appwrite redirects failures as a compact JSON object in `error`. Some
  // providers instead return a standard OAuth error string such as
  // `access_denied`. Parse only bounded, typed fields and never surface the
  // upstream message or description.
  if (rawError.length > 0 && rawError.length <= 4_096) {
    try {
      const parsed: unknown = JSON.parse(rawError);
      if (parsed && typeof parsed === "object") {
        const payload = parsed as Record<string, unknown>;
        type = safeErrorType(payload.type) || type;
        code = safeErrorCode(payload.code) ?? code;
      }
    } catch {
      type = safeErrorType(rawError) || type;
    }
  }

  return { code, type };
}

function getGoogleOAuthErrorKind(
  details: OAuthErrorDetails,
): GoogleOAuthErrorKind {
  const { code, type } = details;

  if (ACCOUNT_CONFLICT_TYPES.has(type) || code === 409) return "account-conflict";
  if (DENIED_ERROR_TYPES.has(type)) return "denied";
  if (CONFIGURATION_ERROR_TYPES.has(type)) return "configuration";
  if (type === "general_rate_limit_exceeded" || code === 429) return "rate-limit";
  if (type === "user_blocked") return "blocked";
  if (type === "user_count_exceeded") return "capacity";
  if (type === "user_missing_id") return "invalid-provider-response";
  if (
    type === "server_error"
    || type === "temporarily_unavailable"
    || type === "user_oauth2_provider_error"
    || type === "user_oauth2_provider_failure"
    || code === 424
    || (code !== null && code >= 500)
  ) {
    return "provider";
  }
  return "unknown";
}

export function parseGoogleOAuthCallback(url: URL): GoogleOAuthCallback | null {
  const result = url.searchParams.get("oauth");
  if (!isGoogleOAuthResult(result)) return null;

  if (result.endsWith("-success")) return { error: null, result };

  const normalizedError = url.searchParams.get("oauth_error");
  return {
    error: isGoogleOAuthErrorKind(normalizedError)
      ? normalizedError
      : getGoogleOAuthErrorKind(readOAuthError(url)),
    result,
  };
}

/**
 * OAuth callback details are useful only once. Consume the allow-listed result
 * and remove provider diagnostics from the address bar without disturbing an
 * unrelated query parameter such as `admin=login`.
 */
export function consumeGoogleOAuthResult(): GoogleOAuthCallback | null {
  if (typeof window === "undefined") return null;

  const url = new URL(window.location.href);
  const callback = parseGoogleOAuthCallback(url);
  if (!callback) return null;

  url.searchParams.delete("oauth");
  for (const parameter of PROVIDER_ERROR_PARAMETERS) {
    url.searchParams.delete(parameter);
  }

  const search = url.searchParams.toString();
  window.history.replaceState(
    window.history.state,
    "",
    `${url.pathname}${search ? `?${search}` : ""}${url.hash}`,
  );

  return callback;
}
