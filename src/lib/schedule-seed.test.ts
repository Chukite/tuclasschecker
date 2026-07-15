import { describe, expect, it } from "vitest";
import {
  createScheduleSeed,
  createScheduleShareUrl,
  MAX_SEED_COURSES,
  MAX_SEED_LENGTH,
  readScheduleSeed,
  readScheduleSeedFromFragment,
  ScheduleSeedError,
} from "./schedule-seed";
import type { PlannedCourse } from "./types";

function course(overrides: Partial<PlannedCourse> = {}): PlannedCourse {
  return {
    id: "el105-910001",
    academicYear: 2569,
    semester: 1,
    code: "EL105",
    nameTh: "ภาษาอังกฤษพื้นฐาน",
    nameEn: "Foundation English",
    section: "910001",
    credits: "3",
    studyTime: "MON 09:30-12:30 SC101",
    testTime: "",
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 20,
    available: 10,
    note: "",
    planYear: 1,
    planTerm: 1,
    ...overrides,
  };
}

describe("schedule seed share links", () => {
  it("generates a valid fragment-only share URL", () => {
    const seed = createScheduleSeed([course()]);
    const link = createScheduleShareUrl("https://example.com/planner?ignored=1", seed);

    expect(link).toBe(`https://example.com/import#${seed}`);
    expect(link.split("#")[0]).not.toContain(seed);
    expect(link).not.toContain("email");
    expect(link).not.toContain("account");
  });

  it("parses the seed from a URL fragment", () => {
    const seed = createScheduleSeed([course({ planYear: 3, planTerm: 2 })]);
    const result = readScheduleSeedFromFragment(`#${seed}`);

    expect(result.seed).toBe(seed);
    expect(result.references).toEqual([{
      id: "el105-910001",
      academicYear: 2569,
      semester: 1,
      code: "EL105",
      section: "910001",
      planYear: 3,
      planTerm: 2,
    }]);
  });

  it("rejects malformed and unsupported seeds", () => {
    expect(() => readScheduleSeed("not-a-seed")).toThrow(ScheduleSeedError);
    expect(() => readScheduleSeed("TUCC2.abc")).toThrowError(expect.objectContaining({ code: "unsupported" }));
    expect(() => readScheduleSeedFromFragment("#TUCC1.%ZZ")).toThrowError(expect.objectContaining({ code: "invalid" }));
  });

  it("rejects seeds over the existing size limit", () => {
    const oversized = `TUCC1.${"A".repeat(MAX_SEED_LENGTH)}`;
    expect(() => readScheduleSeed(oversized)).toThrowError(expect.objectContaining({ code: "too-large" }));
  });

  it("enforces the maximum course count when exporting", () => {
    const courses = Array.from({ length: MAX_SEED_COURSES + 1 }, (_, index) => course({
      id: `course-${index}`,
      code: `C${String(index).padStart(3, "0")}`,
    }));
    expect(() => createScheduleSeed(courses)).toThrowError(expect.objectContaining({ code: "too-many-courses" }));
  });
});
