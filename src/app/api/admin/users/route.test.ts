import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), listAdminUsers: vi.fn(), getAdminUserInspection: vi.fn(), getAdminUserResource: vi.fn() }));
vi.mock("@/lib/admin-auth", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/admin-auth")>(), requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/admin-user-store", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/admin-user-store")>(), listAdminUsers: mocks.listAdminUsers, getAdminUserInspection: mocks.getAdminUserInspection, getAdminUserResource: mocks.getAdminUserResource }));

import { AdminAuthorizationError } from "@/lib/admin-auth";
import { GET as listUsers } from "./route";
import { GET as inspectUser } from "./[userId]/route";

const context = { params: Promise.resolve({ userId: "student-1" }) };

describe("admin user directory and detail APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ $id: "admin-1" });
    mocks.listAdminUsers.mockResolvedValue({ users: [], total: 0, offset: 0, hasMore: false });
    mocks.getAdminUserInspection.mockResolvedValue({ schedule: { userId: "student-1" }, preferences: { courseProgress: { CS101: "completed" } } });
    mocks.getAdminUserResource.mockResolvedValue({ status: "ready", records: [], total: 0 });
  });

  it("authorizes every directory, profile, and resource read before accessing any data", async () => {
    mocks.requireAdmin.mockRejectedValue(new AdminAuthorizationError());
    const responses = [
      await listUsers(new Request("https://example.com/api/admin/users")),
      await inspectUser(new Request("https://example.com/api/admin/users/student-1"), context),
      await inspectUser(new Request("https://example.com/api/admin/users/student-1?resource=sessions"), context),
    ];
    expect(responses.every((response) => response.status === 404)).toBe(true);
    expect(responses.every((response) => response.headers.get("Cache-Control") === "private, no-store")).toBe(true);
    expect(mocks.listAdminUsers).not.toHaveBeenCalled();
    expect(mocks.getAdminUserInspection).not.toHaveBeenCalled();
    expect(mocks.getAdminUserResource).not.toHaveBeenCalled();
  });

  it("passes search and pagination to the directory and returns private responses", async () => {
    const response = await listUsers(new Request("https://example.com/api/admin/users?search=student&offset=25"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mocks.listAdminUsers).toHaveBeenCalledWith("student", 25);
  });

  it("returns full inspection data and separately paginates allowlisted resources", async () => {
    const response = await inspectUser(new Request("https://example.com/api/admin/users/student-1"), context);
    expect((await response.json()).preferences.courseProgress).toEqual({ CS101: "completed" });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await inspectUser(new Request("https://example.com/api/admin/users/student-1?resource=identities&offset=25"), context);
    expect(mocks.getAdminUserResource).toHaveBeenCalledWith("student-1", "identities", 25);
  });

  it("rejects invalid resources, invalid IDs, and invalid offsets without requesting data", async () => {
    expect((await inspectUser(new Request("https://example.com/api/admin/users/student-1?resource=password"), context)).status).toBe(400);
    expect((await inspectUser(new Request("https://example.com/api/admin/users/student-1"), { params: Promise.resolve({ userId: "../account" }) })).status).toBe(400);
    expect((await listUsers(new Request("https://example.com/api/admin/users?offset=-25"))).status).toBe(400);
    expect(mocks.getAdminUserInspection).not.toHaveBeenCalled();
    expect(mocks.getAdminUserResource).not.toHaveBeenCalled();
    expect(mocks.listAdminUsers).not.toHaveBeenCalled();
  });

  it("returns a private 404 when neither an account nor a cloud plan exists", async () => {
    mocks.getAdminUserInspection.mockResolvedValue(null);
    const response = await inspectUser(new Request("https://example.com/api/admin/users/student-1"), context);
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
