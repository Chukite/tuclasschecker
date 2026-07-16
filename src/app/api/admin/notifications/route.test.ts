import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthorizationError extends Error {}
  return {
    AdminAuthorizationError,
    requireAdmin: vi.fn(),
    listAdminNotifications: vi.fn(),
    createNotification: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({ AdminAuthorizationError: mocks.AdminAuthorizationError, requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/content-store", () => ({ listAdminNotifications: mocks.listAdminNotifications, createNotification: mocks.createNotification }));

import { GET, POST } from "./route";

describe("admin notification API authorization", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset().mockRejectedValue(new mocks.AdminAuthorizationError());
    mocks.listAdminNotifications.mockReset();
    mocks.createNotification.mockReset();
  });

  it("returns no admin data to unauthorized requests", async () => {
    const response = await GET();
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found" });
    expect(mocks.listAdminNotifications).not.toHaveBeenCalled();
  });

  it("cannot be bypassed by spoofing admin fields in the client body", async () => {
    const response = await POST(new Request("http://localhost/api/admin/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "vy155692@gmail.com", emailVerification: true, titleTh: "ประกาศ" }),
    }));
    expect(response.status).toBe(404);
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });
});
