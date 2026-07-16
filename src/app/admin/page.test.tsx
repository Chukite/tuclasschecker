import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/components/admin/AdminDashboard", () => ({ default: () => null }));
vi.mock("@/components/admin/AdminAutoAuth", () => ({ default: () => null }));

import AdminPage from "./page";

describe("admin page protection", () => {
  it("renders automatic session authorization for requests without an admin cookie", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(AdminPage()).resolves.toBeTruthy();
  });

  it("allows a verified server-authorized user", async () => {
    mocks.requireAdmin.mockResolvedValueOnce({ $id: "admin" });
    await expect(AdminPage()).resolves.toBeTruthy();
  });
});
