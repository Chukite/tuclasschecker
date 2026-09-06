import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AdminAuthorizationError extends Error {}
  return {
    AdminAuthorizationError,
    requireAdmin: vi.fn(),
    getAdminUserSchedule: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin-auth", () => ({
  AdminAuthorizationError: mocks.AdminAuthorizationError,
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/admin-schedule-store", () => ({
  getAdminUserSchedule: mocks.getAdminUserSchedule,
}));

import { GET } from "./route";

describe("admin individual user schedule API", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockReset().mockResolvedValue({ $id: "admin-id" });
    mocks.getAdminUserSchedule.mockReset().mockResolvedValue({
      userId: "user-123",
      email: "user@example.com",
      name: "Test User",
      courses: [
        {
          id: "course-1",
          code: "CS101",
          nameTh: "คอมพิวเตอร์เบื้องต้น",
          nameEn: "Intro to CS",
          section: "000001",
          credits: "3",
          studyTime: "MON 09:30-11:00 SC101",
          testTime: "",
          campus: "Rangsit",
          instructor: "Ajarn",
          note: "",
          planYear: 1,
          planTerm: 1,
        },
      ],
      activePlanYear: 1,
      activePlanTerm: 1,
      language: "th",
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-02T00:00:00.000Z",
      hasCloudSchedule: true,
    });
  });

  it("returns schedule detail for valid user ID", async () => {
    const request = new Request("http://localhost/api/admin/schedules/user-123");
    const response = await GET(request, { params: Promise.resolve({ userId: "user-123" }) });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.schedule.userId).toBe("user-123");
    expect(data.schedule.courses).toHaveLength(1);
    expect(mocks.getAdminUserSchedule).toHaveBeenCalledWith("user-123");
  });

  it("returns 404 when schedule is not found", async () => {
    mocks.getAdminUserSchedule.mockResolvedValueOnce(null);
    const request = new Request("http://localhost/api/admin/schedules/unknown");
    const response = await GET(request, { params: Promise.resolve({ userId: "unknown" }) });

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe("User schedule not found");
  });

  it("rejects unauthorized callers", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new mocks.AdminAuthorizationError());
    const request = new Request("http://localhost/api/admin/schedules/user-123");
    const response = await GET(request, { params: Promise.resolve({ userId: "user-123" }) });

    expect(response.status).toBe(404);
  });
});
