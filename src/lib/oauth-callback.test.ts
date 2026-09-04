import { beforeEach, describe, expect, it } from "vitest";
import { consumeGoogleOAuthResult } from "./oauth-callback";

describe("Google OAuth callback results", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("consumes a supported result and scrubs provider diagnostics", () => {
    window.history.replaceState(
      {},
      "",
      "/?oauth=google-link-failure&error=access_denied&error_description=private&admin=login#section",
    );

    expect(consumeGoogleOAuthResult()).toEqual({
      error: "denied",
      result: "google-link-failure",
    });
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/?admin=login#section");
  });

  it.each([
    ["user_already_exists", 409, "account-conflict"],
    ["project_provider_disabled", 412, "configuration"],
    ["general_rate_limit_exceeded", 429, "rate-limit"],
    ["user_blocked", 401, "blocked"],
    ["user_count_exceeded", 501, "capacity"],
    ["user_missing_id", 400, "invalid-provider-response"],
    ["user_oauth2_provider_error", 424, "provider"],
    ["user_oauth2_provider_failure", 424, "provider"],
  ] as const)("classifies Appwrite OAuth failure %s", (type, code, expected) => {
    const upstreamError = encodeURIComponent(JSON.stringify({
      code,
      message: "must not be shown",
      type,
    }));
    window.history.replaceState({}, "", `/?oauth=google-login-failure&error=${upstreamError}`);

    expect(consumeGoogleOAuthResult()).toEqual({
      error: expected,
      result: "google-login-failure",
    });
    expect(window.location.search).toBe("");
  });

  it("ignores forged error details on a successful callback", () => {
    window.history.replaceState({}, "", "/?oauth=google-login-success&error=access_denied");

    expect(consumeGoogleOAuthResult()).toEqual({
      error: null,
      result: "google-login-success",
    });
    expect(window.location.search).toBe("");
  });

  it("uses a server-normalized error category instead of raw callback details", () => {
    window.history.replaceState(
      {},
      "",
      "/?oauth=google-link-failure&oauth_error=account-conflict&error=access_denied",
    );

    expect(consumeGoogleOAuthResult()).toEqual({
      error: "account-conflict",
      result: "google-link-failure",
    });
    expect(window.location.search).toBe("");
  });

  it("leaves unrelated or forged callback values untouched", () => {
    window.history.replaceState({}, "", "/?oauth=another-provider&keep=1");

    expect(consumeGoogleOAuthResult()).toBeNull();
    expect(window.location.search).toBe("?oauth=another-provider&keep=1");
  });
});
