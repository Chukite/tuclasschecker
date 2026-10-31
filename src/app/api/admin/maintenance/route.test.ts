import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthorizationError extends Error {}
  return {
    AdminAuthorizationError,
    requireAdmin: vi.fn(),
    updateMaintenanceMode: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({
  AdminAuthorizationError: mocks.AdminAuthorizationError,
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/content-store", () => ({ updateMaintenanceMode: mocks.updateMaintenanceMode }));

import { PATCH } from "./route";

function request(body: unknown) {
  return new Request("http://localhost/api/admin/maintenance", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("admin update-mode API", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset().mockResolvedValue({ $id: "admin-id" });
    mocks.updateMaintenanceMode.mockReset().mockResolvedValue({
      enabled: true,
      updatedAt: "2026-09-02T01:00:00.000Z",
      updatedBy: "admin-id",
    });
  });

  it("persists an explicit switch value for the verified administrator", async () => {
    const response = await PATCH(request({ enabled: true, message: "Back at 18:00" }));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mocks.updateMaintenanceMode).toHaveBeenCalledWith({ enabled: true, message: "Back at 18:00" }, "admin-id");
  });

  it("rejects non-boolean switch values", async () => {
    const response = await PATCH(request({ enabled: "true" }));

    expect(response.status).toBe(400);
    expect(mocks.updateMaintenanceMode).not.toHaveBeenCalled();
  });

  it("authorizes before touching the settings store", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new mocks.AdminAuthorizationError());

    const response = await PATCH(request({ enabled: true }));

    expect(response.status).toBe(404);
    expect(mocks.updateMaintenanceMode).not.toHaveBeenCalled();
  });
});
