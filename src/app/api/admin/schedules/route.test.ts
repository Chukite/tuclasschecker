import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthorizationError extends Error {}
  return {
    AdminAuthorizationError,
    requireAdmin: vi.fn(),
    listAdminUserSchedules: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({
  AdminAuthorizationError: mocks.AdminAuthorizationError,
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/admin-schedule-store", () => ({
  listAdminUserSchedules: mocks.listAdminUserSchedules,
}));

import { GET } from "./route";

describe("admin user schedules list API", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset().mockResolvedValue({ $id: "admin-id" });
    mocks.listAdminUserSchedules.mockReset().mockResolvedValue({
      schedules: [
        {
          userId: "user-1",
          email: "student@example.com",
          name: "Student One",
          courseCount: 5,
          activePlanYear: 2,
          activePlanTerm: 1,
          language: "th",
          createdAt: "2026-09-01T00:00:00.000Z",
          updatedAt: "2026-09-02T00:00:00.000Z",
        },
      ],
      total: 1,
    });
  });

  it("authorizes admin and returns schedules list", async () => {
    const request = new Request("http://localhost/api/admin/schedules?search=student&limit=20");
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const data = await response.json();
    expect(data.schedules).toHaveLength(1);
    expect(data.schedules[0].userId).toBe("user-1");
    expect(mocks.requireAdmin).toHaveBeenCalledTimes(1);
    expect(mocks.listAdminUserSchedules).toHaveBeenCalledWith({
      search: "student",
      course: undefined,
      searchType: undefined,
      limit: 20,
    });
  });

  it("passes course and searchType parameters to listAdminUserSchedules", async () => {
    const request = new Request("http://localhost/api/admin/schedules?search=SA110&type=course&course=SA110");
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(mocks.listAdminUserSchedules).toHaveBeenCalledWith({
      search: "SA110",
      course: "SA110",
      searchType: "course",
      limit: undefined,
    });
  });

  it("rejects unauthorized calls", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new mocks.AdminAuthorizationError());
    const request = new Request("http://localhost/api/admin/schedules");
    const response = await GET(request);

    expect(response.status).toBe(404);
    expect(mocks.listAdminUserSchedules).not.toHaveBeenCalled();
  });
});
