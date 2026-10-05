import { AppwriteException, Client } from "appwrite";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "./appwrite";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.resetModules(); });

async function scheduleApi() {
  vi.stubEnv("NEXT_PUBLIC_APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("NEXT_PUBLIC_APPWRITE_PROJECT_ID", "project-id");
  vi.resetModules();
  return import("./appwrite");
}

describe("cloud schedule write protection", () => {
  it("only treats a missing row as a new schedule", async () => {
    const { loadCloudSchedule } = await scheduleApi();
    vi.spyOn(Client.prototype, "call").mockRejectedValue(new AppwriteException("Missing row", 404, "row_not_found"));
    expect(await loadCloudSchedule("existing-account")).toBeNull();
  });

  it.each(["database_not_found", "table_not_found", "general_route_not_found"])(
    "does not upsert after a %s read failure", async (type) => {
      const { saveCloudSchedule } = await scheduleApi();
      const call = vi.spyOn(Client.prototype, "call").mockRejectedValue(new AppwriteException("Missing resource", 404, type));
      await expect(saveCloudSchedule({ $id: "existing-account" } as AuthUser, {
        courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en",
      })).rejects.toMatchObject({ type });
      expect(call).toHaveBeenCalledTimes(1);
      expect(call.mock.calls[0][0]).toBe("get");
    },
  );

  it("does not turn an unknown stored format into an empty cloud write", async () => {
    const { saveCloudSchedule } = await scheduleApi();
    const call = vi.spyOn(Client.prototype, "call").mockResolvedValue({
      schedule: JSON.stringify({ unexpectedCourses: [{ id: "saved-course" }] }),
      active_plan_year: 1, active_plan_term: 1, language: "en",
      $updatedAt: "2026-10-03T00:00:00.000Z",
    });
    await expect(saveCloudSchedule({ $id: "existing-account" } as AuthUser, {
      courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en",
    })).rejects.toThrow("Cloud sync is paused");
    expect(call).toHaveBeenCalledTimes(1);
    expect(call.mock.calls[0][0]).toBe("get");
  });

  it("loads newer object-based schedules and keeps their exempted courses on save", async () => {
    const { loadCloudSchedule, saveCloudSchedule } = await scheduleApi();
    const planned = { id: "planned", planYear: 1, planTerm: 1, semester: 1 };
    const exempted = { id: "exempted", code: "TU100" };
    const row = { schedule: JSON.stringify({ courses: [planned], exemptedCourses: [exempted] }), active_plan_year: 1, active_plan_term: 1, language: "en", $updatedAt: "2026-10-03T00:00:00.000Z" };
    const call = vi.spyOn(Client.prototype, "call").mockResolvedValue(row);
    expect((await loadCloudSchedule("existing-account"))?.courses).toEqual([planned]);
    await saveCloudSchedule({ $id: "existing-account" } as AuthUser, {
      courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en",
    });
    const writeParams = call.mock.calls.at(-1)![3] as { data: { schedule: string } };
    expect(JSON.parse(writeParams.data.schedule)).toEqual({ courses: [], exemptedCourses: [exempted] });
  });

  it("still saves a deliberately cleared schedule after a successful read", async () => {
    const { saveCloudSchedule } = await scheduleApi();
    const call = vi.spyOn(Client.prototype, "call")
      .mockResolvedValueOnce({ schedule: "[]", active_plan_year: 1, active_plan_term: 1, language: "en", $updatedAt: "2026-10-03T00:00:00.000Z" })
      .mockResolvedValueOnce({ $id: "existing-account" });
    await saveCloudSchedule({ $id: "existing-account" } as AuthUser, {
      courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en",
    });
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls[0][0]).toBe("get");
    expect(call.mock.calls[1][0]).toBe("put");
  });
});
