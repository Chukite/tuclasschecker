import { describe, expect, it } from "vitest";
import { calculateGraduationProgress, courseGroupAssignmentKey, type CourseGroupAssignments, type CurriculumProgram } from "./curriculum";
import type { PlannedCourse } from "./types";

const program: CurriculumProgram = {
  id: "group-correction", facultyId: "fixture", nameTh: "หลักสูตรทดสอบ", nameEn: "Group correction",
  sourceLanguage: "en", sourceUrl: "https://example.test/curriculum", sourceDocument: "fixture.pdf",
  curriculumYear: "2569", totalCredits: 12, dataStatus: "detailed", pathways: [],
  requirements: [{ id: "core-check", groupId: "core", nameTh: "วิชาบังคับ", nameEn: "Core courses",
    type: "courses", courseCodes: ["AA101"] }],
  requirementGroups: [
    { id: "core", nameTh: "วิชาบังคับ", nameEn: "Core", courseCodes: ["AA101"], requiredCredits: 3 },
    { id: "electives", nameTh: "วิชาเลือก", nameEn: "Electives", requiredCredits: 3 },
    { id: "free", nameTh: "วิชาเลือกเสรี", nameEn: "Free electives", requiredCredits: 6 },
    { id: "restricted", nameTh: "วิชาบังคับอื่น", nameEn: "Other required courses", courseCodes: ["BB102"], requiredCredits: 3 },
  ],
};

function course(code: string): PlannedCourse {
  return {
    id: code, code, nameTh: code, nameEn: code, credits: "3", planYear: 1, planTerm: 1,
    academicYear: 2569, semester: 1, section: "001", studyTime: "", testTime: "", campus: "", instructor: "",
    capacity: 0, enrolled: 0, available: 0, note: "", progressStatus: "completed",
  };
}

function calculate(code: string, assignments: CourseGroupAssignments) {
  return calculateGraduationProgress([course(code)], program, null, null, null, {}, null, assignments);
}

describe("course group corrections", () => {
  it("lets a saved choice override an automatic match without counting the course in both groups", () => {
    const result = calculate("AA101", { [courseGroupAssignmentKey(program.id, null, null, "AA101")]: "electives" });
    expect(result.courseProgress[0].primaryGroupId).toBe("electives");
    expect(result.courseGroups.find((group) => group.id === "core")?.completedCredits).toBe(0);
    expect(result.courseGroups.find((group) => group.id === "electives")?.completedCredits).toBe(3);
    expect(result.requirements.find((requirement) => requirement.id === "core-check")?.status).toBe("missing");
    expect(result.completedCredits).toBe(3);
  });

  it("moves a manually assigned course out of its old group", () => {
    const key = courseGroupAssignmentKey(program.id, null, null, "XX999");
    expect(calculate("XX999", { [key]: "electives" }).courseProgress[0].primaryGroupId).toBe("electives");
    const corrected = calculate("XX999", { [key]: "free" });
    expect(corrected.courseGroups.find((group) => group.id === "electives")?.completedCredits).toBe(0);
    expect(corrected.courseGroups.find((group) => group.id === "free")?.completedCredits).toBe(3);
    expect(corrected.completedCredits).toBe(3);
  });

  it("restores automatic matching when a saved choice is removed", () => {
    const key = courseGroupAssignmentKey(program.id, null, null, "AA101");
    expect(calculate("AA101", { [key]: "free" }).courseProgress[0].primaryGroupId).toBe("free");
    expect(calculate("AA101", {}).courseProgress[0].primaryGroupId).toBe("core");
    const unmapped = calculate("XX999", {});
    expect(unmapped.courseProgress[0].primaryGroupId).toBeNull();
    expect(unmapped.completedCredits).toBe(0);
  });

  it.each(["restricted", "unmapped-courses", "missing-group"])("rejects an ineligible correction to %s", (groupId) => {
    const result = calculate("AA101", { [courseGroupAssignmentKey(program.id, null, null, "AA101")]: groupId });
    expect(result.courseProgress[0].primaryGroupId).toBe("core");
    expect(result.completedCredits).toBe(3);
  });

  it("keeps choices scoped to the selected program, route, and focus", () => {
    const result = calculate("AA101", {
      [courseGroupAssignmentKey("another-program", null, null, "AA101")]: "free",
      [courseGroupAssignmentKey(program.id, "another-route", null, "AA101")]: "free",
      [courseGroupAssignmentKey(program.id, null, "another-focus", "AA101")]: "free",
    });
    expect(result.courseProgress[0].primaryGroupId).toBe("core");
  });
});
