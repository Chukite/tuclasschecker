import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), notFound: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/components/admin/AdminDashboard", () => ({ default: () => null }));

import AdminPage from "./page";

describe("admin page protection", () => {
  it("renders the not-found boundary before any admin UI for unauthorized users", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error("unauthorized"));
    mocks.notFound.mockImplementationOnce(() => { throw new Error("NEXT_NOT_FOUND"); });
    await expect(AdminPage()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledOnce();
  });

  it("allows a verified server-authorized user", async () => {
    mocks.requireAdmin.mockResolvedValueOnce({ $id: "admin" });
    await expect(AdminPage()).resolves.toBeTruthy();
  });
});
