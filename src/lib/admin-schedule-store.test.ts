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

  it("lists schedules and enriches them with user profiles", async () => {
    mocks.appwriteServerFetch.mockImplementation(async (path: string) => {
      if (path.includes("/rows")) {
        return {
          total: 1,
          rows: [
            {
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
            },
          ],
        };
      }
      if (path.includes("/users")) {
        return {
          total: 1,
          users: [
            {
              $id: "user-abc",
              email: "student@tu.ac.th",
              name: "TU Student",
            },
          ],
        };
      }
      throw new Error(`Unexpected path ${path}`);
    });

    const result = await listAdminUserSchedules();
    expect(result.schedules).toHaveLength(1);
    expect(result.schedules[0]).toMatchObject({
      userId: "user-abc",
      email: "student@tu.ac.th",
      name: "TU Student",
      courseCount: 1,
      activePlanYear: 1,
      activePlanTerm: 1,
    });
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
});
