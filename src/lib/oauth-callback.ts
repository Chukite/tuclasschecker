export type GoogleOAuthResult =
  | "google-link-failure"
  | "google-link-success"
  | "google-login-failure"
  | "google-login-success";

const GOOGLE_OAUTH_RESULTS = new Set<GoogleOAuthResult>([
  "google-link-failure",
  "google-link-success",
  "google-login-failure",
  "google-login-success",
]);

const PROVIDER_ERROR_PARAMETERS = [
  "error",
  "error_code",
  "error_description",
  "error_uri",
];

/**
 * OAuth callback details are useful only once. Consume the allow-listed result
 * and remove provider diagnostics from the address bar without disturbing an
 * unrelated query parameter such as `admin=login`.
 */
export function consumeGoogleOAuthResult(): GoogleOAuthResult | null {
  if (typeof window === "undefined") return null;

  const url = new URL(window.location.href);
  const value = url.searchParams.get("oauth");
  if (!value || !GOOGLE_OAUTH_RESULTS.has(value as GoogleOAuthResult)) return null;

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

  return value as GoogleOAuthResult;
}
