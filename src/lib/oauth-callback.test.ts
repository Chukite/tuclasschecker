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

    expect(consumeGoogleOAuthResult()).toBe("google-link-failure");
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/?admin=login#section");
  });

  it("leaves unrelated or forged callback values untouched", () => {
    window.history.replaceState({}, "", "/?oauth=another-provider&keep=1");

    expect(consumeGoogleOAuthResult()).toBeNull();
    expect(window.location.search).toBe("?oauth=another-provider&keep=1");
  });
});
