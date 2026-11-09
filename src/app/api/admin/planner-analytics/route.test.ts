import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), analytics: vi.fn() }));
vi.mock("@/lib/admin-auth", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/admin-auth")>(), requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/planner-analytics-store", () => ({ getPlannerAnalytics: mocks.analytics }));

import { AdminAuthorizationError } from "@/lib/admin-auth";
import { AppwriteServerError } from "@/lib/appwrite-server";
import { GET } from "./route";

describe("admin planner analytics API", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.requireAdmin.mockResolvedValue({ $id: "admin" }); mocks.analytics.mockResolvedValue({ courses: [], scope: { schedules: 0 } }); });

  it("authorizes before reading even a cached snapshot", async () => {
    mocks.requireAdmin.mockRejectedValue(new AdminAuthorizationError());
    const response = await GET();
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mocks.analytics).not.toHaveBeenCalled();
  });

  it("returns aggregate data privately and repeats authorization on each request", async () => {
    const first = await GET();
    await GET();
    expect(await first.json()).toMatchObject({ courses: [], scope: { schedules: 0 } });
    expect(first.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mocks.requireAdmin).toHaveBeenCalledTimes(2);
  });

  it("does not expose provider errors or credentials", async () => {
    mocks.analytics.mockRejectedValue(new AppwriteServerError(403, "sensitive-provider-message"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).not.toContain("sensitive-provider-message");
  });
});
