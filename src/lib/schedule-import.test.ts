import { describe, expect, it, vi } from "vitest";
import {
  applyScheduleImport,
  createScheduleImportPreview,
  findPlanConflicts,
  MaintenanceModeError,
  resolveSeedCourseReferences,
  type SeedResolutionResult,
} from "./schedule-import";
import type { SeedCourseReference } from "./schedule-seed";
import type { PlannedCourse } from "./types";

function course(code: string, overrides: Partial<PlannedCourse> = {}): PlannedCourse {
  return {
    id: `${code.toLowerCase()}-910001`,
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
    ...overrides,
  };
}

function reference(value: PlannedCourse): SeedCourseReference {
  return {
    id: value.id,
    academicYear: value.academicYear,
    semester: value.semester,
    code: value.code,
    section: value.section,
    planYear: value.planYear,
    planTerm: value.planTerm,
  };
}

function resolution(courses: PlannedCourse[], missing: SeedResolutionResult["missing"] = []): SeedResolutionResult {
  return {
    resolved: courses.map((value) => ({ reference: reference(value), course: value, usedSectionFallback: false })),
    missing,
  };
}

describe("schedule import planning", () => {
  it("merges by course code within the same destination year and term", () => {
    const unrelated = course("KEEP101");
    const otherTerm = course("REP101", { id: "other-term", planTerm: 2, section: "920001" });
    const existing = course("REP101", { section: "910001" });
    const incoming = course("REP101", { id: "rep-new", section: "910002" });

    expect(applyScheduleImport([unrelated, otherTerm, existing], [incoming], "merge")).toEqual([
      unrelated,
      otherTerm,
      incoming,
    ]);
  });

  it("fully replaces the current plan with resolved imported courses", () => {
    const incoming = course("NEW101", { planYear: 2, planTerm: 2 });
    expect(applyScheduleImport([course("OLD101")], [incoming], "replace")).toEqual([incoming]);
  });

  it("detects exact duplicates and skips replacing their stored object", () => {
    const duplicate = course("DUP101");
    const preview = createScheduleImportPreview([duplicate], resolution([{ ...duplicate }]));
    const merged = applyScheduleImport([duplicate], [{ ...duplicate }], "merge");

    expect(preview.duplicates).toEqual([{ ...duplicate }]);
    expect(merged[0]).toBe(duplicate);
  });

  it("detects section replacements with existing and shared sections", () => {
    const current = course("REP101", { section: "910001" });
    const incoming = course("REP101", { id: "rep-2", section: "910009" });
    const preview = createScheduleImportPreview([current], resolution([incoming]));

    expect(preview.replacements).toEqual([{ current, incoming }]);
  });

  it("keeps unresolved references in the missing-course category", () => {
    const missingCourse = course("MISS101");
    const preview = createScheduleImportPreview([], resolution([], [{
      reference: reference(missingCourse),
      reason: "not-found",
    }]));

    expect(preview.missing).toHaveLength(1);
    expect(preview.missing[0].reference.code).toBe("MISS101");
  });

  it("detects changed time, room, and instructor metadata", () => {
    const current = course("META101", {
      studyTime: "MON 09:00-10:00 OLD101",
      instructor: "Old Instructor",
      available: 15,
    });
    const incoming = course("META101", {
      studyTime: "TUE 10:00-11:00 NEW202",
      instructor: "New Instructor",
      available: 3,
    });
    const preview = createScheduleImportPreview([current], resolution([incoming]));

    expect(preview.metadataChanges[0].differences.map((change) => change.field)).toEqual(expect.arrayContaining([
      "studyTime",
      "instructor",
    ]));
    expect(preview.metadataChanges[0].differences.map((change) => change.field)).not.toContain("available");
  });

  it("separates shared-plan conflicts from new class and exam merge conflicts", () => {
    const currentClass = course("KEEP101", { studyTime: "MON 09:00-10:00 A101" });
    const currentExam = course("KEEP102", { studyTime: "TUE 08:00-09:00", testTime: "MIDTERM 10/10/2026 09:00-11:00 E1" });
    const incomingClass = course("NEW101", { id: "new-class", studyTime: "MON 09:30-10:30 B202" });
    const incomingExam = course("NEW102", { id: "new-exam", studyTime: "WED 08:00-09:00", testTime: "MIDTERM 10/10/2026 10:00-12:00 E2" });
    const internalConflict = course("NEW103", { id: "new-internal", studyTime: "MON 09:45-10:15 C303" });
    const preview = createScheduleImportPreview(
      [currentClass, currentExam],
      resolution([incomingClass, incomingExam, internalConflict]),
    );

    expect(preview.sharedPlanConflicts.some((conflict) => conflict.kind === "class")).toBe(true);
    expect(preview.introducedMergeConflicts.some((conflict) => conflict.kind === "class" && conflict.first === "KEEP101")).toBe(true);
    expect(preview.introducedMergeConflicts.some((conflict) => conflict.kind === "exam")).toBe(true);
  });

  it("does not compare conflicts across different destination terms", () => {
    const first = course("ONE101", { planTerm: 1 });
    const second = course("TWO101", { id: "two", planTerm: 2 });
    expect(findPlanConflicts([first, second])).toEqual([]);
  });

});

describe("seed course resolution", () => {
  it("prefers the original ID and falls back to the exact matching section", async () => {
    const original = course("EL105", { id: "original-id", section: "910001" });
    const replacementId = course("TU100", { id: "latest-id", section: "920001" });
    const references = [reference(original), { ...reference(replacementId), id: "old-id" }];
    const fetcher = vi.fn(async (url: string) => ({
      ok: true,
      json: async () => ({ courses: url.includes("EL105") ? [original] : [replacementId] }),
    }));

    const result = await resolveSeedCourseReferences(references, { fetcher });

    expect(result.resolved[0]).toMatchObject({ course: original, usedSectionFallback: false });
    expect(result.resolved[1]).toMatchObject({ course: replacementId, usedSectionFallback: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("reports missing courses and limits concurrent lookups", async () => {
    const references = Array.from({ length: 9 }, (_, index) => reference(course(`C${index}01`, {
      id: `id-${index}`,
      section: `91${String(index).padStart(4, "0")}`,
    })));
    let active = 0;
    let peak = 0;
    const fetcher = vi.fn(async () => {
      active += 1;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active -= 1;
      return { ok: true, json: async () => ({ courses: [] }) };
    });

    const result = await resolveSeedCourseReferences(references, { fetcher, concurrency: 4 });

    expect(result.missing).toHaveLength(9);
    expect(peak).toBeLessThanOrEqual(4);
  });

  it("propagates update mode so the import page can leave the service", async () => {
    const fetcher = vi.fn(async () => ({
      ok: false,
      headers: { get: (name: string) => name.toLowerCase() === "x-tucc-maintenance" ? "1" : null },
      json: async () => ({ code: "maintenance" }),
    }));

    await expect(resolveSeedCourseReferences([reference(course("PAUSE101"))], { fetcher }))
      .rejects.toBeInstanceOf(MaintenanceModeError);
  });
});
