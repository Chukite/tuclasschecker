import { beforeEach, describe, expect, it } from "vitest";
import { readLocalSchedule, restoreCourses, scopedStorageKey, writeLocalSchedule } from "./schedule-storage";
import type { PlannedCourse } from "./types";

beforeEach(() => localStorage.clear());

describe("schedule storage version compatibility", () => {
  const course = { id: "saved-course", code: "TU101", semester: 1, planYear: 1, planTerm: 1 } as PlannedCourse;
  const exemption = { id: "exempted-course", code: "TU100" };

  it("restores courses from both legacy arrays and newer objects", () => {
    expect(restoreCourses(JSON.stringify([course]))).toEqual([course]);
    expect(restoreCourses(JSON.stringify({ courses: [course], exemptedCourses: [exemption] }))).toEqual([course]);
  });

  it("preserves new fields when an older caller edits its own planned courses", () => {
    localStorage.setItem(scopedStorageKey("schedule", "owner"), JSON.stringify({ courses: [course], exemptedCourses: [exemption] }));
    expect(readLocalSchedule("owner").courses).toEqual([course]);
    writeLocalSchedule("owner", { courses: [], activePlanYear: 1, activePlanTerm: 1, language: "en" });
    expect(JSON.parse(localStorage.getItem(scopedStorageKey("schedule", "owner"))!)).toEqual({ courses: [], exemptedCourses: [exemption] });
    expect(localStorage.getItem(scopedStorageKey("schedule", "different-owner"))).toBeNull();
  });
});

