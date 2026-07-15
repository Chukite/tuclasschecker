import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadImportScheduleContext, persistConfirmedScheduleImport } from "./schedule-import-persistence";
import { readLocalSchedule, setActiveLocalOwner, writeLocalSchedule } from "./schedule-storage";
import type { AuthUser } from "./appwrite";
import type { PlannedCourse } from "./types";

function course(code: string): PlannedCourse {
  return {
    id: `${code}-id`,
    academicYear: 2569,
    semester: 1,
    code,
    nameTh: code,
    nameEn: code,
    section: "910001",
    credits: "3",
    studyTime: "MON 09:00-10:00 SC101",
    testTime: "",
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 20,
    available: 10,
    note: "",
    planYear: 1,
    planTerm: 1,
  };
}

function schedule(courses: PlannedCourse[]) {
  return { courses, activePlanYear: 1 as const, activePlanTerm: 1 as const, language: "en" as const };
}

describe("confirmed import persistence", () => {
  beforeEach(() => localStorage.clear());

  it("keeps guest imports isolated from account storage", async () => {
    writeLocalSchedule("account-a", schedule([course("ACCOUNT101")]));
    await persistConfirmedScheduleImport({ user: null, schedule: schedule([course("GUEST101")]) });

    expect(readLocalSchedule().courses.map((value) => value.code)).toEqual(["GUEST101"]);
    expect(readLocalSchedule("account-a").courses.map((value) => value.code)).toEqual(["ACCOUNT101"]);
  });

  it("keeps authenticated imports isolated from guest storage", async () => {
    const user = { $id: "account-a" } as AuthUser;
    writeLocalSchedule(undefined, schedule([course("GUEST101")]));
    await persistConfirmedScheduleImport({
      user,
      schedule: schedule([course("ACCOUNT101")]),
      saveCloud: vi.fn().mockResolvedValue({ $updatedAt: "2026-07-15T00:00:00.000Z" }),
    });

    expect(readLocalSchedule("account-a").courses.map((value) => value.code)).toEqual(["ACCOUNT101"]);
    expect(readLocalSchedule().courses.map((value) => value.code)).toEqual(["GUEST101"]);
  });

  it("persists locally before reporting a cloud save failure", async () => {
    const user = { $id: "account-a" } as AuthUser;
    const saveCloud = vi.fn().mockRejectedValue(new Error("Appwrite unavailable"));
    const result = await persistConfirmedScheduleImport({
      user,
      schedule: schedule([course("OFFLINE101")]),
      saveCloud,
    });

    expect(result).toEqual({ localSaved: true, cloudStatus: "error" });
    expect(readLocalSchedule("account-a").courses.map((value) => value.code)).toEqual(["OFFLINE101"]);
    expect(readLocalSchedule().courses).toEqual([]);
  });

  it("uses the remembered account namespace when authentication is temporarily unavailable", async () => {
    writeLocalSchedule(undefined, schedule([course("GUEST101")]));
    writeLocalSchedule("account-a", schedule([course("ACCOUNT101")]));
    setActiveLocalOwner("account-a");

    const context = await loadImportScheduleContext({
      getUser: vi.fn().mockRejectedValue(new Error("Appwrite unavailable")),
    });

    expect(context.localUserId).toBe("account-a");
    expect(context.schedule.courses.map((value) => value.code)).toEqual(["ACCOUNT101"]);
    expect(readLocalSchedule().courses.map((value) => value.code)).toEqual(["GUEST101"]);
  });
});
