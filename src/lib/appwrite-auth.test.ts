import { AppwriteException } from "appwrite";
import { describe, expect, it } from "vitest";
import { getAuthenticationErrorKind } from "./appwrite";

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
