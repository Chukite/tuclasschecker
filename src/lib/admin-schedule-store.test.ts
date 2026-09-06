import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class AppwriteServerError extends Error {
    status: number;
    constructor(status: number, message = "error") {
      super(message);
      this.status = status;
    }
  }
  return {
    AppwriteServerError,
    appwriteServerFetch: vi.fn(),
    getAppwriteServerConfig: vi.fn(() => ({
      databaseId: "tu_classes",
      scheduleTableId: "user_schedules",
    })),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("./appwrite-server", () => ({
  AppwriteServerError: mocks.AppwriteServerError,
  appwriteQuery: (method: string, attribute?: string, values: unknown[] = []) =>
    JSON.stringify({ method, attribute, values }),
  appwriteServerFetch: mocks.appwriteServerFetch,
  getAppwriteServerConfig: mocks.getAppwriteServerConfig,
  tableRowsPath: (tableId: string, rowId?: string) =>
    `/tablesdb/tu_classes/tables/${tableId}/rows${rowId ? `/${rowId}` : ""}`,
}));

import { getAdminUserSchedule, listAdminUserSchedules } from "./admin-schedule-store";

describe("admin schedule store", () => {
  beforeEach(() => {
    mocks.appwriteServerFetch.mockReset();
  });

  it("returns empty array without querying database when search is empty to save read costs", async () => {
    const result = await listAdminUserSchedules();
    expect(result.schedules).toHaveLength(0);
    expect(result.total).toBe(0);
    expect(mocks.appwriteServerFetch).not.toHaveBeenCalled();
  });

  it("searches schedule by user ID and enriches with user email and profile", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/rows/user-abc")) {
        return {
          $id: "user-abc",
          schedule: JSON.stringify([
            {
              id: "c1",
              code: "TU100",
              nameTh: "พลเมือง",
              nameEn: "Civic",
              section: "000001",
              credits: "3",
              studyTime: "MON 09:30-11:00",
              planYear: 1,
              planTerm: 1,
            },
          ]),
          active_plan_year: 1,
          active_plan_term: 1,
          language: "th",
          $createdAt: "2026-09-01T00:00:00.000Z",
          $updatedAt: "2026-09-02T00:00:00.000Z",
        };
      }
      if (path.includes("/users/user-abc")) {
        return {
          $id: "user-abc",
          email: "student@tu.ac.th",
          name: "TU Student",
        };
      }
      throw new mocks.AppwriteServerError(404);
    });

    const result = await listAdminUserSchedules({ search: "user-abc" });
    expect(result.schedules).toHaveLength(1);
    expect(result.schedules[0]).toMatchObject({
      userId: "user-abc",
      email: "student@tu.ac.th",
      name: "TU Student",
      courseCount: 1,
      activePlanYear: 1,
      activePlanTerm: 1,
      hasCloudSchedule: true,
    });
  });

  it("filters out 'No name' placeholder and keeps email", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/rows/user-noname")) {
        return {
          $id: "user-noname",
          schedule: "[]",
          active_plan_year: 1,
          active_plan_term: 1,
          language: "th",
          $createdAt: "2026-09-01T00:00:00.000Z",
          $updatedAt: "2026-09-02T00:00:00.000Z",
        };
      }
      if (path.includes("/users/user-noname")) {
        return {
          $id: "user-noname",
          email: "noname@tu.ac.th",
          name: "No name",
        };
      }
      throw new mocks.AppwriteServerError(404);
    });

    const detail = await getAdminUserSchedule("user-noname");
    expect(detail).not.toBeNull();
    expect(detail?.name).toBeUndefined();
    expect(detail?.email).toBe("noname@tu.ac.th");
  });

  it("handles user who registered in Appwrite Auth but has no schedule saved yet", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/users/user-noschedule")) {
        return {
          $id: "user-noschedule",
          email: "noschedule@tu.ac.th",
          name: "Empty User",
        };
      }
      if (path.includes("/rows/user-noschedule")) {
        throw new mocks.AppwriteServerError(404);
      }
      throw new Error(`Unexpected path ${path}`);
    });

    const detail = await getAdminUserSchedule("user-noschedule");
    expect(detail).not.toBeNull();
    expect(detail?.userId).toBe("user-noschedule");
    expect(detail?.email).toBe("noschedule@tu.ac.th");
    expect(detail?.hasCloudSchedule).toBe(false);
    expect(detail?.courses).toEqual([]);
  });

  it("gets full schedule detail for a user", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/rows/user-abc")) {
        return {
          $id: "user-abc",
          schedule: JSON.stringify([
            {
              id: "c1",
              code: "TU100",
              nameTh: "พลเมือง",
              nameEn: "Civic",
              section: "000001",
              credits: "3",
              studyTime: "MON 09:30-11:00",
              planYear: 1,
              planTerm: 1,
            },
          ]),
          active_plan_year: 1,
          active_plan_term: 1,
          language: "th",
          $createdAt: "2026-09-01T00:00:00.000Z",
          $updatedAt: "2026-09-02T00:00:00.000Z",
        };
      }
      if (path.includes("/users/user-abc")) {
        return {
          $id: "user-abc",
          email: "student@tu.ac.th",
          name: "TU Student",
        };
      }
      throw new mocks.AppwriteServerError(404);
    });

    const detail = await getAdminUserSchedule("user-abc");
    expect(detail).not.toBeNull();
    expect(detail?.userId).toBe("user-abc");
    expect(detail?.courses).toHaveLength(1);
    expect(detail?.courses[0].code).toBe("TU100");
    expect(detail?.hasCloudSchedule).toBe(true);
  });

  it("finds all students who registered for a specific course code like SA110", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/rows")) {
        return {
          total: 2,
          rows: [
            {
              $id: "student-1",
              schedule: JSON.stringify([
                {
                  id: "sa110-1",
                  code: "SA110",
                  nameTh: "สังคมวิทยาเบื้องต้น",
                  nameEn: "Intro to Sociology",
                  section: "000001",
                  credits: "3",
                  studyTime: "TUE 09:30-11:00",
                  planYear: 1,
                  planTerm: 2,
                },
                {
                  id: "tu100-1",
                  code: "TU100",
                  credits: "3",
                  planYear: 1,
                  planTerm: 1,
                },
              ]),
              active_plan_year: 1,
              active_plan_term: 2,
              language: "th",
              $createdAt: "2026-09-01T00:00:00.000Z",
              $updatedAt: "2026-09-02T00:00:00.000Z",
            },
            {
              $id: "student-2",
              schedule: JSON.stringify([
                {
                  id: "sa110-2",
                  code: "SA 110",
                  nameTh: "สังคมวิทยาเบื้องต้น",
                  nameEn: "Intro to Sociology",
                  section: "000002",
                  credits: "3",
                  studyTime: "THU 13:30-15:00",
                  planYear: 2,
                  planTerm: 1,
                },
              ]),
              active_plan_year: 2,
              active_plan_term: 1,
              language: "en",
              $createdAt: "2026-09-01T00:00:00.000Z",
              $updatedAt: "2026-09-03T00:00:00.000Z",
            },
            {
              $id: "student-3",
              schedule: JSON.stringify([
                {
                  id: "cs101-1",
                  code: "CS101",
                  credits: "3",
                  planYear: 1,
                  planTerm: 1,
                },
              ]),
              active_plan_year: 1,
              active_plan_term: 1,
              language: "th",
              $createdAt: "2026-09-01T00:00:00.000Z",
              $updatedAt: "2026-09-01T00:00:00.000Z",
            },
          ],
        };
      }
      if (path.includes("/users/student-1")) {
        return {
          $id: "student-1",
          email: "student1@gmail.com",
          name: "Student One",
        };
      }
      if (path.includes("/users/student-2")) {
        return {
          $id: "student-2",
          email: "student2@gmail.com",
          name: "Student Two",
        };
      }
      throw new mocks.AppwriteServerError(404);
    });

    // Auto smart search detects SA110 as course code
    const result = await listAdminUserSchedules({ search: "SA110" });
    expect(result.schedules).toHaveLength(2);

    expect(result.schedules[0].userId).toBe("student-1");
    expect(result.schedules[0].email).toBe("student1@gmail.com");
    expect(result.schedules[0].matchedCourses).toHaveLength(1);
    expect(result.schedules[0].matchedCourses?.[0].code).toBe("SA110");
    expect(result.schedules[0].matchedCourses?.[0].section).toBe("000001");

    expect(result.schedules[1].userId).toBe("student-2");
    expect(result.schedules[1].email).toBe("student2@gmail.com");
    expect(result.schedules[1].matchedCourses).toHaveLength(1);
    expect(result.schedules[1].matchedCourses?.[0].code).toBe("SA 110");
    expect(result.schedules[1].matchedCourses?.[0].section).toBe("000002");
  });

  it("handles case-insensitive and space-forgiving course search", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/rows")) {
        return {
          total: 1,
          rows: [
            {
              $id: "student-1",
              schedule: JSON.stringify([
                {
                  id: "sa110-1",
                  code: "SA110",
                  section: "000001",
                  planYear: 1,
                  planTerm: 1,
                },
              ]),
              active_plan_year: 1,
              active_plan_term: 1,
              language: "th",
              $createdAt: "2026-09-01T00:00:00.000Z",
              $updatedAt: "2026-09-02T00:00:00.000Z",
            },
          ],
        };
      }
      if (path.includes("/users/student-1")) {
        return {
          $id: "student-1",
          email: "student1@gmail.com",
        };
      }
      throw new mocks.AppwriteServerError(404);
    });

    const result = await listAdminUserSchedules({ course: "sa 110" });
    expect(result.schedules).toHaveLength(1);
    expect(result.schedules[0].userId).toBe("student-1");
  });
});
