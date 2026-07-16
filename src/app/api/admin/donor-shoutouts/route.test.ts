import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthorizationError extends Error {}
  return { AdminAuthorizationError, requireAdmin: vi.fn(), list: vi.fn(), create: vi.fn() };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({ AdminAuthorizationError: mocks.AdminAuthorizationError, requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/content-store", () => ({ listAdminDonorShoutouts: mocks.list, createDonorShoutout: mocks.create }));

import { GET, POST } from "./route";

describe("admin donor API authorization", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset().mockRejectedValue(new mocks.AdminAuthorizationError());
    mocks.list.mockReset();
    mocks.create.mockReset();
  });

  it("rejects unauthorized reads before loading donor data", async () => {
    expect((await GET()).status).toBe(404);
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("rejects unauthorized writes before validating client-controlled data", async () => {
    const response = await POST(new Request("http://localhost/api/admin/donor-shoutouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Spoofed", isPublished: true }),
    }));
    expect(response.status).toBe(404);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
