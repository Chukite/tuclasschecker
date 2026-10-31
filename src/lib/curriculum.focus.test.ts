import { describe, expect, it } from "vitest";
import {
  CURRICULUM_PROGRAMS,
  calculateGraduationProgress,
  type CurriculumProgram,
} from "./curriculum";
import type { PlannedCourse } from "./types";

function plannedCourse(code: string): PlannedCourse {
  return {
    id: code,
    academicYear: 2569,
    semester: 1,
    code,
    nameTh: code,
    nameEn: code,
    section: "001",
    credits: "3",
    studyTime: "",
    testTime: "",
    campus: "",
    instructor: "",
    capacity: 0,
    enrolled: 0,
    available: 0,
    note: "",
    planYear: 1,
    planTerm: 1,
  };
}

const focusProgram: CurriculumProgram = {
  id: "focus-fixture",
  facultyId: "fixture-faculty",
  nameTh: "หลักสูตรทดสอบตัวเลือกเน้นหนัก",
  nameEn: "Focus fixture",
  sourceLanguage: "th",
  sourceUrl: "https://example.test/focus",
  curriculumYear: "2569",
  totalCredits: 12,
  dataStatus: "detailed",
  sourceDocument: "focus-fixture.pdf",
  requirements: [
    {
      id: "shared-core",
      nameTh: "วิชาบังคับร่วม",
      nameEn: "Shared core",
      type: "courses",
      courseCodes: ["AA101"],
      groupId: "shared-core",
    },
    {
      id: "generic-emphasis",
      nameTh: "เน้นหนักแบบทั่วไป",
      nameEn: "Generic emphasis",
      type: "courses",
      courseCodes: ["BB102"],
      groupId: "generic-emphasis",
    },
  ],
  requirementGroups: [
    {
      id: "shared-core",
      nameTh: "วิชาบังคับร่วม",
      nameEn: "Shared core",
      requiredCredits: 3,
      courseCodes: ["AA101"],
    },
    {
      id: "generic-emphasis",
      nameTh: "เน้นหนักแบบทั่วไป",
      nameEn: "Generic emphasis",
      requiredCredits: 3,
      courseCodes: ["BB102"],
    },
  ],
  pathways: [],
  focusOptions: [
    {
      id: "research-emphasis",
      nameTh: "เน้นหนักการวิจัย",
      nameEn: "Research emphasis",
      kind: "emphasis",
      totalCredits: 15,
      replaceRequirementGroupIds: ["generic-emphasis"],
      requirements: [
        {
          id: "research-emphasis",
          nameTh: "วิชาเน้นหนักการวิจัย",
          nameEn: "Research emphasis courses",
          type: "courses",
          courseCodes: ["CC103"],
          groupId: "research-emphasis",
        },
      ],
      requirementGroups: [
        {
          id: "research-emphasis",
          nameTh: "วิชาเน้นหนักการวิจัย",
          nameEn: "Research emphasis courses",
          requiredCredits: 3,
          courseCodes: ["CC103"],
        },
      ],
    },
  ],
};

describe("curriculum focus choices", () => {
  it("replaces only the selected generic requirement group", () => {
    const progress = calculateGraduationProgress(
      [plannedCourse("AA101"), plannedCourse("BB102"), plannedCourse("CC103")],
      focusProgram,
      null,
      null,
      null,
      { AA101: "completed", BB102: "completed", CC103: "completed" },
      "research-emphasis",
    );

    expect(progress.totalCredits).toBe(15);
    expect(progress.requirements.map((requirement) => requirement.id)).toEqual([
      "degree-total",
      "shared-core",
      "research-emphasis",
    ]);
    expect(progress.requirements.find((requirement) => requirement.id === "research-emphasis")?.matchedCourseCodes)
      .toEqual(["CC103"]);
    expect(progress.courseProgress.find((course) => course.code === "BB102")?.primaryGroupId).toBeNull();
    expect(progress.courseProgress.find((course) => course.code === "CC103")?.primaryGroupId)
      .toBe("research-emphasis");
  });

  it("supports focus choices declared by a selected pathway", () => {
    const pathwayFocusProgram: CurriculumProgram = {
      ...focusProgram,
      focusOptions: [],
      pathways: [{
        id: "route-a",
        nameTh: "แผน A",
        nameEn: "Route A",
        totalCredits: 15,
        focusOptions: focusProgram.focusOptions,
      }],
    };
    const progress = calculateGraduationProgress(
      [plannedCourse("CC103")],
      pathwayFocusProgram,
      null,
      null,
      "route-a",
      { CC103: "completed" },
      "research-emphasis",
    );

    expect(progress.totalCredits).toBe(15);
    expect(progress.requirements.some((requirement) => requirement.id === "research-emphasis")).toBe(true);
  });

  it("audits the source-backed Sociology and Anthropology emphasis routes", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยาบัณฑิต"),
    );
    expect(program?.focusOptions?.map((option) => option.id)).toEqual([
      "sociology-emphasis",
      "anthropology-emphasis",
      "museum-cultural-heritage-emphasis",
    ]);

    const progress = calculateGraduationProgress(
      ["SO310", "SO312", "SO210", "SO240"].map(plannedCourse),
      program!,
      null,
      null,
      null,
      {
        SO310: "completed",
        SO312: "completed",
        SO210: "completed",
        SO240: "completed",
      },
      "sociology-emphasis",
    );
    const emphasisRequirements = progress.requirements.filter((requirement) =>
      requirement.id.startsWith("soc-anth-emphasis-sociology-"),
    );

    expect(emphasisRequirements).toHaveLength(2);
    expect(emphasisRequirements.every((requirement) => requirement.status === "completed")).toBe(true);
    expect(progress.courseProgress.find((course) => course.code === "SO310")?.groupPath.map((group) => group.id))
      .toEqual(["soc-anth-specific", "soc-anth-major", "soc-anth-major-emphasis", "soc-anth-emphasis-sociology-core"]);
  });
});
