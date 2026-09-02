import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), getMaintenance: vi.fn(), listNotifications: vi.fn(), listDonors: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/content-store", () => ({
  getAdminMaintenanceMode: mocks.getMaintenance,
  listAdminNotifications: mocks.listNotifications,
  listAdminDonorShoutouts: mocks.listDonors,
}));
vi.mock("@/components/admin/AdminDashboard", () => ({ default: () => null }));
vi.mock("@/components/admin/AdminAutoAuth", () => ({ default: () => null }));

import AdminPage from "./page";

describe("admin page protection", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset();
    mocks.getMaintenance.mockReset();
    mocks.listNotifications.mockReset();
    mocks.listDonors.mockReset();
  });

  it("renders automatic session authorization for requests without an admin cookie", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(AdminPage()).resolves.toBeTruthy();
    expect(mocks.listNotifications).not.toHaveBeenCalled();
    expect(mocks.listDonors).not.toHaveBeenCalled();
    expect(mocks.getMaintenance).not.toHaveBeenCalled();
  });

  it("allows a verified server-authorized user", async () => {
    mocks.requireAdmin.mockResolvedValueOnce({ $id: "admin" });
    mocks.listNotifications.mockResolvedValueOnce([]);
    mocks.listDonors.mockResolvedValueOnce([]);
    mocks.getMaintenance.mockResolvedValueOnce({ enabled: false });
    await expect(AdminPage()).resolves.toBeTruthy();
    expect(mocks.listNotifications).toHaveBeenCalledTimes(1);
    expect(mocks.listDonors).toHaveBeenCalledTimes(1);
    expect(mocks.getMaintenance).toHaveBeenCalledTimes(1);
  });
});
