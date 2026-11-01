import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./appwrite-server", async (importOriginal) => ({
  ...await importOriginal<typeof import("./appwrite-server")>(),
  appwriteServerFetch: vi.fn(),
  getAppwriteServerConfig: () => ({ scheduleTableId: "user_schedules", securityTableId: "security_state" }),
  tableRowsPath: (table: string, id?: string) => `/tables/${table}/rows${id ? `/${id}` : ""}`,
}));
vi.mock("./realtime-sync-store", () => ({ inspectRealtimeUser: vi.fn().mockResolvedValue({ userActive: true, activeDevices: [{ deviceId: "device-1" }] }) }));

import { AppwriteServerError, appwriteServerFetch } from "./appwrite-server";
import { getAdminUserInspection, getAdminUserResource, listAdminUsers, parseAdminUserOffset } from "./admin-user-store";

const fetchMock = vi.mocked(appwriteServerFetch);
const user = {
  $id: "student-1", name: "Student", email: "student@example.com", phone: "+66123456789", status: true,
  emailVerification: true, phoneVerification: false, password: "private-hash", hash: "argon2", hashOptions: { salt: "private-salt" },
  passwordUpdate: "2026-10-01T00:00:00.000Z", labels: ["student"], mfa: true,
  prefs: { campusId: 1, facultyId: "science", majorId: "cs", pathwayId: "research", focusId: "ai", currentPlanYear: 2,
    currentPlanTerm: 1, courseProgress: { CS101: "completed" }, courseGroupAssignments: { CS101: "core" },
    academicHistory: [{ id: "history-1", name: "Transfer", credits: 3, status: "transfer" }],
    realtimeScheduleSync: false, liquidGlass: false, custom: { zero: 0, empty: "", token: "private-custom-token" } },
};
const saved = {
  $id: "student-1", $createdAt: "2026-10-01T00:00:00.000Z", $updatedAt: "2026-11-01T00:00:00.000Z",
  active_plan_year: 2, active_plan_term: 1, language: "en", $permissions: [],
  schedule: JSON.stringify({ courses: [{ id: "cs101", code: "CS101", credits: "3", planYear: 2, planTerm: 1, progressStatus: "completed", secret: "private-course-secret" }],
    exemptedCourses: [{ id: "tu100", code: "TU100", credits: "3" }], extra: { futureField: "preserved", accessToken: "private-extra-token" } }),
};

describe("complete admin user inspection", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async (path) => {
      if (path === "/users/student-1") return structuredClone(user);
      if (path === "/tables/user_schedules/rows/student-1") return structuredClone(saved);
      throw new Error("Unexpected request");
    });
  });

  it("includes all preferences, progress, history, exemptions and unknown stored fields while redacting credentials", async () => {
    const result = await getAdminUserInspection("student-1");
    expect(result?.preferences).toMatchObject({ facultyId: "science", courseProgress: { CS101: "completed" }, realtimeScheduleSync: false,
      academicHistory: [{ name: "Transfer", credits: 3 }], custom: { zero: 0, empty: "", token: "[redacted]" } });
    expect(result?.account.data).toMatchObject({ phone: "+66123456789", mfa: true, passwordUpdate: user.passwordUpdate, password: "[redacted]" });
    expect(result?.cloudSchedule.data?.schedule).toMatchObject({ exemptedCourses: [{ code: "TU100" }], extra: { futureField: "preserved", accessToken: "[redacted]" } });
    expect(result?.schedule.courses[0]).toMatchObject({ code: "CS101", progressStatus: "completed", secret: "[redacted]" });
    expect(JSON.stringify(result)).not.toMatch(/private-/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("inspects accounts without cloud schedules", async () => {
    fetchMock.mockImplementation(async (path) => {
      if (path === "/users/student-1") return user;
      throw new AppwriteServerError(404, undefined, "row_not_found");
    });
    const result = await getAdminUserInspection("student-1");
    expect(result?.account.status).toBe("ready");
    expect(result?.cloudSchedule.status).toBe("missing");
    expect(result?.schedule.hasCloudSchedule).toBe(false);
    expect(result?.preferences.courseProgress).toEqual({ CS101: "completed" });
  });

  it("resolves the saved faculty, major and campus to readable names and keeps the original preferences", async () => {
    const prefs = { facultyId: "science", majorId: "science-52fb4edd143e", campusId: 2, currentPlanYear: 2, currentPlanTerm: 3 };
    fetchMock.mockImplementation(async (path) => path === "/users/student-1" ? { ...user, prefs } : saved);
    const result = await getAdminUserInspection("student-1");
    expect(result?.academicProfile).toMatchObject({
      faculty: { id: "science", nameTh: expect.stringContaining("วิทยาศาสตร์"), nameEn: expect.stringContaining("Science") },
      major: { id: "science-52fb4edd143e", nameTh: "วิทยาศาสตรบัณฑิต สาขาวิชาคณิตศาสตร์" },
      campus: { id: "2", nameTh: "ศูนย์รังสิต", nameEn: "Rangsit Campus" },
      studyYear: 2, term: 3,
    });
    expect(result?.preferences).toEqual(prefs);
  });

  it("keeps unrecognized academic IDs visible and does not invent unset choices or study positions", async () => {
    fetchMock.mockImplementation(async (path) => path === "/users/student-1" ? { ...user, prefs: { majorId: "retired-major" } } : saved);
    const result = await getAdminUserInspection("student-1");
    expect(result?.academicProfile).toMatchObject({
      major: { id: "retired-major", nameTh: null, nameEn: null },
      faculty: { id: null, nameTh: null, nameEn: null },
      studyYear: null, term: null,
    });
  });

  it("retains orphaned cloud plans and reports a missing Auth account", async () => {
    fetchMock.mockImplementation(async (path) => {
      if (path.includes("/tables/")) return saved;
      throw new AppwriteServerError(404, undefined, "user_not_found");
    });
    const result = await getAdminUserInspection("student-1");
    expect(result?.account.status).toBe("missing");
    expect(result?.academicProfile).toBeNull();
    expect(result?.schedule.courses).toHaveLength(1);
  });

  it("reports unreadable sections without claiming records do not exist", async () => {
    fetchMock.mockImplementation(async (path) => {
      if (path === "/users/student-1") return user;
      throw new AppwriteServerError(403, "private provider message");
    });
    const result = await getAdminUserInspection("student-1");
    expect(result?.cloudSchedule.status).toBe("unavailable");
    expect(result?.cloudSchedule.message).toMatch(/read permissions/);
    expect(JSON.stringify(result)).not.toContain("private provider message");
  });

  it("preserves malformed payloads instead of hiding the user", async () => {
    fetchMock.mockImplementation(async (path) => path.includes("/tables/") ? { ...saved, schedule: "unreadable saved text" } : user);
    const result = await getAdminUserInspection("student-1");
    expect(result?.scheduleParseError).toBeTruthy();
    expect(result?.cloudSchedule.data?.schedule).toBe("unreadable saved text");
  });

  it("returns null only when both user and plan are confirmed missing", async () => {
    fetchMock.mockImplementation(async (path) => { throw new AppwriteServerError(404, undefined, path.startsWith("/users") ? "user_not_found" : "row_not_found"); });
    expect(await getAdminUserInspection("student-1")).toBeNull();
    fetchMock.mockRejectedValue(new AppwriteServerError(403));
    await expect(getAdminUserInspection("student-1")).rejects.toBeInstanceOf(AppwriteServerError);
  });

  it("lists all accounts with pagination without requiring any schedule rows", async () => {
    fetchMock.mockResolvedValue({ total: 60, users: Array.from({ length: 25 }, (_, index) => ({ ...user, $id: `user-${index}` })) });
    const page = await listAdminUsers("student", 25);
    expect(page).toMatchObject({ offset: 25, total: 60, hasMore: true });
    expect(page.users).toHaveLength(25);
    expect(JSON.stringify(page)).not.toContain("private-hash");
    const url = new URL(String(fetchMock.mock.calls[0][0]), "https://test.invalid");
    expect(url.pathname).toBe("/users");
    expect(url.searchParams.get("search")).toBe("student");
    expect(url.searchParams.getAll("queries[]").map((query) => JSON.parse(query))).toContainEqual({ method: "offset", values: [25] });
  });

  it("supports exact ID fallback when full-text search has no matches", async () => {
    fetchMock.mockImplementation(async (path) => path.startsWith("/users?") ? { users: [], total: 0 } : user);
    expect((await listAdminUsers("student-1")).users[0].userId).toBe("student-1");
  });

  it("filters linked identities by the inspected user and redacts OAuth credentials while preserving expiry metadata", async () => {
    fetchMock.mockResolvedValue({ total: 1, identities: [{ $id: "identity-1", userId: "student-1", provider: "google", providerAccessToken: "private-oauth-token", providerRefreshToken: "private-refresh", providerAccessTokenExpiry: "2026-12-01" }] });
    const result = await getAdminUserResource("student-1", "identities");
    const url = new URL(String(fetchMock.mock.calls[0][0]), "https://test.invalid");
    expect(url.pathname).toBe("/users/identities");
    expect(url.searchParams.getAll("queries[]").map((query) => JSON.parse(query))).toContainEqual({ method: "equal", attribute: "userId", values: ["student-1"] });
    expect(result.records[0].providerAccessTokenExpiry).toBe("2026-12-01");
    expect(JSON.stringify(result)).not.toMatch(/private-/);
  });

  it("pages the full sessions response locally because Appwrite sessions does not support queries", async () => {
    fetchMock.mockResolvedValue({ total: 27, sessions: Array.from({ length: 27 }, (_, index) => ({ $id: `session-${index}`, ip: "192.0.2.1", secret: "private-session" })) });
    const result = await getAdminUserResource("student-1", "sessions", 25);
    expect(fetchMock).toHaveBeenCalledWith("/users/student-1/sessions");
    expect(result).toMatchObject({ total: 27, offset: 25, hasMore: false });
    expect(result.records).toHaveLength(2);
    expect(result.records[0].$id).toBe("session-25");
    expect(result.records[0].secret).toBe("[redacted]");
  });

  it("retains recovery-code availability without reading recovery codes", async () => {
    fetchMock.mockResolvedValue({ totp: true, email: true, recoveryCode: true });
    expect((await getAdminUserResource("student-1", "mfa")).records[0].recoveryCode).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("/users/student-1/mfa/factors");
  });

  it("makes unsupported resources explicit and never exposes upstream messages", async () => {
    fetchMock.mockRejectedValue(new AppwriteServerError(404, "private provider message"));
    const result = await getAdminUserResource("student-1", "logs");
    expect(result.status).toBe("unavailable");
    expect(result.message).toMatch(/unavailable/);
    expect(JSON.stringify(result)).not.toContain("private provider message");
  });

  it("redacts secrets from nested callback URLs in activity payloads", async () => {
    fetchMock.mockResolvedValue({ total: 1, logs: [{ data: { callback: "https://example.com/verify?secret=private-callback&userId=student-1" } }] });
    const result = await getAdminUserResource("student-1", "logs");
    expect(JSON.stringify(result)).not.toContain("private-callback");
    expect(JSON.stringify(result)).toContain("student-1");
  });

  it("validates IDs and page offsets before reading user data", async () => {
    await expect(getAdminUserInspection("../account")).rejects.toThrow("Invalid user ID");
    expect(fetchMock).not.toHaveBeenCalled();
    for (const value of ["-1", "1.5", "NaN", "Infinity", "1e6"]) expect(() => parseAdminUserOffset(value)).toThrow();
    expect(parseAdminUserOffset(null)).toBe(0);
    expect(parseAdminUserOffset("25")).toBe(25);
  });
});
