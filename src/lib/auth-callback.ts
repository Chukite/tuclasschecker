export type AuthCallbackCredentials = {
  userId: string;
  secret: string;
};

const USER_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
const SECRET_PATTERN = /^[a-zA-Z0-9._~-]{16,1024}$/;

export function validAuthCallbackCredentials(
  value: Partial<AuthCallbackCredentials>,
): value is AuthCallbackCredentials {
  return typeof value.userId === "string"
    && USER_ID_PATTERN.test(value.userId)
    && typeof value.secret === "string"
    && SECRET_PATTERN.test(value.secret);
}

/**
 * Authentication providers have to start these callbacks with query-string
 * credentials. Proxy immediately moves them into the URL fragment so the
 * rendered page, subresource requests, browser history, and referrers do not
 * retain them. This function consumes the fragment once and scrubs it before
 * the credentials are used.
 */
export function consumeAuthCallbackFragment(): AuthCallbackCredentials | null {
  if (typeof window === "undefined") return null;

  const fragment = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  const params = new URLSearchParams(fragment);
  const value = {
    userId: params.get("userId")?.trim() ?? "",
    secret: params.get("secret")?.trim() ?? "",
  };

  if (params.has("userId") || params.has("secret")) {
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
  }

  return validAuthCallbackCredentials(value) ? value : null;
}
