import { beforeEach, describe, expect, it, vi } from "vitest";

const headerMocks = vi.hoisted(() => ({ cookies: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: headerMocks.cookies }));

import { AdminAuthorizationError, authorizeAdminUser, requireAdmin } from "./admin-auth";

const allowedUser = { $id: "admin-user-id", email: " VY155692@GMAIL.COM ", emailVerification: true };

describe("administrator authorization", () => {
  beforeEach(() => {
    process.env.ADMIN_EMAIL = "vy155692@gmail.com";
    delete process.env.ADMIN_USER_ID;
    vi.restoreAllMocks();
  });

  it("denies a logged-out request", async () => {
    headerMocks.cookies.mockResolvedValue({ get: vi.fn().mockReturnValue(undefined) });
    await expect(requireAdmin()).rejects.toBeInstanceOf(AdminAuthorizationError);
  });

  it("denies normal and different-email users", () => {
    expect(() => authorizeAdminUser({ ...allowedUser, email: "student@example.com" })).toThrow(AdminAuthorizationError);
    expect(() => authorizeAdminUser({ ...allowedUser, email: "other@gmail.com" })).toThrow(AdminAuthorizationError);
  });

  it("denies an unverified allowlisted email", () => {
    expect(() => authorizeAdminUser({ ...allowedUser, emailVerification: false })).toThrow(AdminAuthorizationError);
  });

  it("allows the normalized verified administrator email", () => {
    expect(authorizeAdminUser(allowedUser).$id).toBe("admin-user-id");
  });

  it("requires the stable user ID when configured", () => {
    process.env.ADMIN_USER_ID = "expected-id";
    expect(() => authorizeAdminUser(allowedUser)).toThrow(AdminAuthorizationError);
    expect(authorizeAdminUser({ ...allowedUser, $id: "expected-id" }).$id).toBe("expected-id");
  });

  it("fails closed when ADMIN_EMAIL is missing", () => {
    delete process.env.ADMIN_EMAIL;
    expect(() => authorizeAdminUser(allowedUser)).toThrow(AdminAuthorizationError);
  });
});
