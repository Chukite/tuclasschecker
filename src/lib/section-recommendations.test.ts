import { describe, expect, it } from "vitest";
import { findConflicts, parseMeetings } from "./schedule";
import { courseSectionKey, findSectionRecommendations } from "./section-recommendations";
import type { Course, PlannedCourse } from "./types";

function course(code: string, studyTime: string, section = "1"): PlannedCourse {
  return {
    id: `${code}-${section}`, code, section, studyTime, academicYear: 2569, semester: 1,
    nameTh: code, nameEn: code, credits: "1", testTime: "", campus: "", instructor: "",
    capacity: 30, enrolled: 30, available: 0, note: "", planYear: 1, planTerm: 1,
  };
}

describe("section recommendations", () => {
  it("keeps conflicts elsewhere in the timetable while counting the improvement", () => {
    const courses = [course("AA100", "MON 09:00-12:00"), course("BB100", "MON 10:00-11:00"), course("CC100", "TUE 09:00-11:00"), course("DD100", "TUE 10:00-12:00")];
    const alternative = course("AA100", "WED 09:00-12:00", "2");
    expect(findSectionRecommendations(courses, { [courseSectionKey(courses[0])]: [alternative] }, findConflicts(courses)))
      .toEqual([{ course: courses[0], section: alternative, removedConflicts: 1 }]);
  });

  it("uses timetable fit rather than cached seat counts and breaks ties by section", () => {
    const courses = [course("AA100", "MON 09:00-12:00"), course("BB100", "MON 10:00-11:00")];
    const later = { ...course("AA100", "TUE 09:00-12:00", "10"), available: 100 };
    const earlier = course("AA100", "WED 09:00-12:00", "2");
    expect(findSectionRecommendations(courses, { [courseSectionKey(courses[0])]: [later, earlier] }, findConflicts(courses))[0].section).toBe(earlier);
  });

  it("does not recommend unknown teaching times or a section that introduces as many clashes", () => {
    const courses = [course("AA100", "MON 09:00-12:00"), course("BB100", "MON 10:00-11:00\nTUE 10:00-11:00")];
    const alternatives = [course("AA100", "", "2"), course("AA100", "TUE 09:00-12:00", "3")];
    expect(findSectionRecommendations(courses, { [courseSectionKey(courses[0])]: alternatives }, findConflicts(courses))).toEqual([]);
  });

  it("matches complete timetable recalculation over varied meetings and alternatives", () => {
    const days = ["MON", "TUE", "WED", "THU", "FRI"];
    const time = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
    for (let seed = 0; seed < 30; seed += 1) {
      const courses = Array.from({ length: 8 }, (_, index) => course(`AA${100 + index}`, `${days[(seed + index) % 5]} ${time(8 + index % 3)}-${time(10 + index % 3)} R1\n${days[(seed + index + 1) % 5]} 10:00-12:00 R2`));
      const sections: Record<string, Course[]> = {};
      for (const [index, current] of courses.entries()) sections[courseSectionKey(current)] = Array.from({ length: 7 }, (_, section) => course(current.code, `${days[(seed + index + section) % 5]} ${time(8 + section % 5)}-${time(10 + section % 5)} R1`, String(section + 2)));
      const before = findConflicts(courses).filter((conflict) => conflict.kind === "class");
      const expected = courses.flatMap((current) => {
        if (!before.some((conflict) => conflict.first === current.code || conflict.second === current.code)) return [];
        const alternatives = sections[courseSectionKey(current)].filter((section) => section.studyTime !== current.studyTime && parseMeetings(section).length)
          .map((section) => ({ section, count: findConflicts(courses.map((entry) => entry.id === current.id ? { ...section, planYear: 1, planTerm: 1 } : entry)).filter((conflict) => conflict.kind === "class").length }))
          .filter((entry) => entry.count < before.length)
          .sort((left, right) => left.count - right.count || left.section.section.localeCompare(right.section.section, "en", { numeric: true }));
        return alternatives[0] ? [{ course: current, section: alternatives[0].section, removedConflicts: before.length - alternatives[0].count }] : [];
      });
      expect(findSectionRecommendations(courses, sections, before), `timetable ${seed}`).toEqual(expected);
    }
  });
});
