import { AppwriteException } from "appwrite";
import { describe, expect, it } from "vitest";
import { getAuthenticationErrorKind, resolveOAuthCallbackOrigin } from "./appwrite";

describe("authentication error classification", () => {
  it.each([
    ["user_invalid_credentials", 401, "invalid-credentials"],
    ["user_already_exists", 409, "already-exists"],
    ["user_blocked", 401, "blocked"],
    ["user_password_reset_required", 412, "password-reset-required"],
    ["general_rate_limit_exceeded", 429, "rate-limit"],
    ["general_unknown_origin", 403, "configuration"],
    ["project_invalid_success_url", 400, "configuration"],
    ["project_provider_disabled", 412, "configuration"],
    ["user_auth_method_unsupported", 501, "configuration"],
    ["general_argument_invalid", 400, "validation"],
    ["general_server_error", 503, "network"],
  ] as const)("maps %s (%i) to %s", (type, code, expected) => {
    expect(getAuthenticationErrorKind(new AppwriteException("private upstream detail", code, type))).toBe(expected);
  });

  it("treats browser fetch failures as network failures", () => {
    expect(getAuthenticationErrorKind(new TypeError("Failed to fetch"))).toBe("network");
  });

  it("does not expose arbitrary errors as credential failures", () => {
    expect(getAuthenticationErrorKind(new Error("unexpected"))).toBe("server");
  });
});

describe("Google OAuth callback origin", () => {
  it("uses the registered production origin from deployed aliases", () => {
    expect(resolveOAuthCallbackOrigin(
      "https://tu-class-check-preview.vercel.app",
      "https://tuclasscheck.chukite.me/some-ignored-path",
    )).toBe("https://tuclasscheck.chukite.me");
  });

  it.each(["http://localhost:3000", "http://127.0.0.1:3000"])(
    "keeps local development on %s",
    (origin) => {
      expect(resolveOAuthCallbackOrigin(origin, "https://tuclasscheck.chukite.me")).toBe(origin);
    },
  );

  it("falls back to the browser origin when the configured URL is unsafe", () => {
    expect(resolveOAuthCallbackOrigin(
      "https://tuclasscheck.chukite.me",
      "http://insecure.example.test",
    )).toBe("https://tuclasscheck.chukite.me");
  });
});
