import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthorizationError extends Error {}
  return {
    AdminAuthorizationError,
    requireAdmin: vi.fn(),
    getMaintenance: vi.fn(),
    listNotifications: vi.fn(),
    listDonors: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({
  AdminAuthorizationError: mocks.AdminAuthorizationError,
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/content-store", () => ({
  getAdminMaintenanceMode: mocks.getMaintenance,
  listAdminNotifications: mocks.listNotifications,
  listAdminDonorShoutouts: mocks.listDonors,
}));

import { GET } from "./route";

describe("combined admin content API", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset().mockResolvedValue({ $id: "admin" });
    mocks.getMaintenance.mockReset().mockResolvedValue({ enabled: false });
    mocks.listNotifications.mockReset().mockResolvedValue([{ id: "notice" }]);
    mocks.listDonors.mockReset().mockResolvedValue([{ id: "supporter" }]);
  });

  it("authorizes once and loads both collections in one request", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      maintenance: { enabled: false },
      notifications: [{ id: "notice" }],
      shoutouts: [{ id: "supporter" }],
    });
    expect(mocks.requireAdmin).toHaveBeenCalledTimes(1);
    expect(mocks.getMaintenance).toHaveBeenCalledTimes(1);
    expect(mocks.listNotifications).toHaveBeenCalledTimes(1);
    expect(mocks.listDonors).toHaveBeenCalledTimes(1);
  });

  it("does not touch content storage when authorization fails", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new mocks.AdminAuthorizationError());

    const response = await GET();

    expect(response.status).toBe(404);
    expect(mocks.listNotifications).not.toHaveBeenCalled();
    expect(mocks.listDonors).not.toHaveBeenCalled();
    expect(mocks.getMaintenance).not.toHaveBeenCalled();
  });
});
