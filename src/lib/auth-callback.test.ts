import { afterEach, describe, expect, it } from "vitest";
import { consumeAuthCallbackFragment, validAuthCallbackCredentials } from "./auth-callback";

describe("sensitive authentication callbacks", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("consumes valid fragment credentials and immediately removes them from the URL", () => {
    window.history.replaceState(
      null,
      "",
      "/reset-password?lang=en#userId=user-123&secret=0123456789abcdef0123456789abcdef",
    );

    expect(consumeAuthCallbackFragment()).toEqual({
      userId: "user-123",
      secret: "0123456789abcdef0123456789abcdef",
    });
    expect(window.location.href).not.toContain("secret");
    expect(window.location.pathname).toBe("/reset-password");
    expect(window.location.search).toBe("?lang=en");
    expect(window.location.hash).toBe("");
  });

  it("scrubs malformed credentials without returning them", () => {
    window.history.replaceState(null, "", "/verify-email#userId=bad%2Fid&secret=short");

    expect(consumeAuthCallbackFragment()).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("bounds Appwrite user IDs and secrets", () => {
    expect(validAuthCallbackCredentials({ userId: "a", secret: "a".repeat(16) })).toBe(true);
    expect(validAuthCallbackCredentials({ userId: ".bad", secret: "a".repeat(16) })).toBe(false);
    expect(validAuthCallbackCredentials({ userId: "a", secret: "a".repeat(1025) })).toBe(false);
  });
});
