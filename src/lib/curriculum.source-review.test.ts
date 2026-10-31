import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CURRICULUM_PROGRAMS,
  calculateGraduationProgress,
  courseGroupAssignmentKey,
  type RequirementGroupProgress,
} from "./curriculum";
import type { PlannedCourse } from "./types";
import generalEducationCatalog from "@/data/general-education-courses.json";

type ReviewedTitleDecision = {
  sourceDocument: string;
  code: string;
  page: number;
  action: string;
  nameEn?: string;
  nameTh?: string;
};

function program(id: string) {
  const result = CURRICULUM_PROGRAMS.find((p) => p.id === id);
  if (!result) throw new Error(`Missing curriculum ${id}`);
  return result;
}
function planned(code: string, credits = 3): PlannedCourse {
  return {
    id: code, code, nameTh: code, nameEn: code, credits: String(credits), planYear: 1, planTerm: 1,
    academicYear: 2569, semester: 1, section: "001", studyTime: "", testTime: "", campus: "", instructor: "",
    capacity: 0, enrolled: 0, available: 0, note: "", progressStatus: "completed",
  };
}
function flatten(groups: RequirementGroupProgress[]): RequirementGroupProgress[] {
  return groups.flatMap((g) => [g, ...flatten(g.childGroups)]);
}
function assignmentsFor(programId: string, placements: Record<string, string>) {
  return Object.fromEntries(Object.entries(placements).map(([code, groupId]) =>
    [courseGroupAssignmentKey(programId, null, null, code), groupId],
  ));
}
function plannedFromCatalog(p: ReturnType<typeof program>, codes: string[]) {
  return codes.map((code) => {
    const row = p.courseList?.courses.find((c) => c.code === code);
    if (!row || row.credits === null) throw new Error(`Missing source credit ${p.id}/${code}`);
    return planned(code, row.credits);
  });
}

describe("official source corrections from the curriculum audit", () => {
  it("preserves all 103 separately reviewed Thai title corrections, including wrapped titles and centuries", () => {
    const review = JSON.parse(readFileSync("scripts/curriculum-thai-title-line-reviews.json", "utf8")) as {
      decisions: ReviewedTitleDecision[];
    };
    const catalog = JSON.parse(readFileSync("src/data/curriculum-courses.json", "utf8")) as {
      documents: Record<string, { courses: { code: string; page: number; nameTh: string }[] }>;
    };
    const corrections = review.decisions.filter((d) => d.action === "correct-title");
    expect(corrections).toHaveLength(103);
    expect(review.decisions.filter((d) => d.action === "not-title")).toHaveLength(19);
    for (const correction of corrections) {
      const rows = catalog.documents[correction.sourceDocument].courses
        .filter((c) => c.code === correction.code && c.page === correction.page);
      expect(rows.length, `${correction.sourceDocument}/${correction.code}/${correction.page}`).toBeGreaterThan(0);
      for (const row of rows) expect(row.nameTh).toBe(correction.nameTh);
    }
    expect(catalog.documents["Architecture-and-Planning/BUP-Urban-Planning-2566.pdf"].courses
      .find((c) => c.code === "UP457")?.nameTh).toBe("การวางแผนปฏิบัติการเพื่อส่งเสริมการเปลี่ยนแปลงให้เกิดสังคมที่ยั่งยืนและพลวัต");
  });

  it("keeps Thai title text separate from the CN472 and fractional Chinese credit cells", () => {
    const catalog = JSON.parse(readFileSync("src/data/curriculum-courses.json", "utf8")) as {
      documents: Record<string, { courses: { code: string; nameTh: string; credits: number }[] }>;
    };
    const computer = catalog.documents["Engineering/BEng-Computer-Engineering-2566-Faculty.pdf"].courses;
    const chinese = catalog.documents["Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf"].courses;
    expect(computer.find((c) => c.code === "CN472")).toMatchObject({ nameTh: "โครงงานวิจัยทางวิศวกรรมคอมพิวเตอร์ 2", credits: 7 });
    expect(chinese.find((c) => c.code === "CH111")).toMatchObject({ nameTh: "ปริทัศน์ประวัติศาสตร์จีน", credits: 1.5 });
    expect(chinese.find((c) => c.code === "CH112")).toMatchObject({ nameTh: "ปริทัศน์ประเทศจีนร่วมสมัย", credits: 1.5 });
  });

  it("preserves all 128 individually rendered title corrections in the generated source rows", () => {
    const review = JSON.parse(readFileSync("scripts/curriculum-title-line-reviews.json", "utf8")) as {
      decisions: ReviewedTitleDecision[];
    };
    const catalog = JSON.parse(readFileSync("src/data/curriculum-courses.json", "utf8")) as {
      documents: Record<string, { courses: { code: string; page: number; nameEn: string; nameTh: string | null }[] }>;
    };
    const corrections = review.decisions.filter((d) => d.action === "correct-title");
    expect(corrections).toHaveLength(128);
    expect(review.decisions.filter((d) => d.action === "not-title")).toHaveLength(15);
    for (const correction of corrections) {
      const rows = catalog.documents[correction.sourceDocument].courses
        .filter((c) => c.code === correction.code && c.page === correction.page);
      expect(rows.length, `${correction.sourceDocument}/${correction.code}/${correction.page}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.nameEn).toBe(correction.nameEn);
        if (correction.nameTh !== undefined) expect(row.nameTh).toBe(correction.nameTh);
      }
    }
  });

  it("keeps Thai PPE campus sources, fixed courses and internship/research credits explicit", () => {
    for (const [id, count] of [["interdisciplinary-eb94e0a2890c", 93], ["interdisciplinary-6ed82dbadbb2", 97]] as const) {
      const p = program(id);
      expect(p.totalCredits).toBe(126);
      expect(p.curriculumYear).toBe("2566");
      expect(p.courseList?.courses).toHaveLength(count);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(15);
      expect(p.pathways).toHaveLength(3);
      for (const [code, credits] of [["IP400", 3], ["IP401", 2], ["IP402", 4]] as const) {
        expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({ credits, category: "required" });
      }
      expect(p.courseList?.courses.find((c) => c.code === "CI200")?.category).toBe("choice");
      expect(p.courseList?.courses.find((c) => c.code === "IP220")?.category).toBe("choice");
      expect(p.courseList?.courses.find((c) => c.code === "IP447")?.nameEn).toBe("Politics and Business in East and Southeast Asia");
      expect(p.courseList?.courses.find((c) => c.code === "IP498")?.nameEn).toContain("Humanities");
      expect(p.sourceNoteEn).toContain("135hours/term");
    }
    expect(program("interdisciplinary-eb94e0a2890c").sourceDocument).toContain("PPE-Tha-Prachan-Full-Curriculum-2566.pdf");
  });

  it("requires two complete Thai PPE fields and the matching GE course", () => {
    const p = program("interdisciplinary-6ed82dbadbb2");
    const partial = calculateGraduationProgress(["IP220", "IP221", "IP320", "IP322", "IP223", "IP323", "IP224", "IP225", "TU154"].map((c) => planned(c)), p);
    expect(flatten(partial.courseGroups).find((g) => g.id === "ppe-thai-lampang-fields")?.status).not.toBe("completed");
    const pair = ["IP220", "IP221", "IP320", "IP322", "IP224", "IP225", "IP330", "IP331"];
    const wrongMath = calculateGraduationProgress([...pair, "TU103"].map((c) => planned(c)), p);
    expect(wrongMath.requirements.find((r) => r.id === "ppe-thai-lampang-fields-math-link")?.status).not.toBe("completed");
    const correct = calculateGraduationProgress([...pair, "TU154"].map((c) => planned(c)), p);
    expect(correct.requirements.find((r) => r.id === "ppe-thai-lampang-fields-math-link")?.status).toBe("completed");
  });

  it("uses Thai PPE's selected field pair and Lampang's narrow free-elective exclusion", () => {
    const p = program("interdisciplinary-6ed82dbadbb2");
    const path = p.pathways.find((entry) => entry.id.endsWith("philosophy-economics"))!;
    const result = calculateGraduationProgress([planned("CIS116"), planned("FR171"), planned("LAS101"), planned("TU101")], p, null, null, path.id, {}, null,
      Object.fromEntries(["FR171", "LAS101", "TU101"].map((code) => [courseGroupAssignmentKey(p.id, path.id, null, code), "ppe-thai-lampang-free"])));
    expect(flatten(result.courseGroups).find((g) => g.id === "ppe-thai-lampang-ge-math")?.status).toBe("completed");
    expect(flatten(result.courseGroups).find((g) => g.id === "ppe-thai-lampang-free")?.completedCredits).toBe(6);
  });

  it("uses English Medicine's own244-credit structure with seven free credits", () => {
    const p = program("medicine-d10708f95577");
    expect(p.totalCredits).toBe(244);
    expect(p.curriculumYear).toBe("2568");
    expect(p.courseList?.courses).toHaveLength(103);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(70);
    expect(p.requirementGroups?.find((g) => g.id === "md-english-foundation")?.requiredCredits).toBe(83);
    expect(p.requirementGroups?.find((g) => g.id === "md-english-profession")?.requiredCredits).toBe(118);
    expect(p.requirementGroups?.find((g) => g.id === "md-english-free")?.requiredCredits).toBe(7);
    expect(p.courseList?.courses.find((c) => c.code === "EL296")?.nameEn).toBe("Academic English for Science Disciplines 1");
    expect(p.courseList?.courses.find((c) => c.code === "MD389")?.nameEn).toBe("Selected Topics in Medical Education and Medical Profession III");
    expect(p.sourceNoteEn).toContain("comprehensive medical exams1and2");
  });

  it("requires English Medicine's MD402 and accepts foreign-language GE as free electives", () => {
    const p = program("medicine-d10708f95577");
    const options = calculateGraduationProgress([planned("MD583", 4), planned("MD584", 4), planned("MD585", 4)], p);
    expect(options.requirements.find((r) => r.id === "md-english-ambulatory-required")?.status).toBe("missing");
    const free = calculateGraduationProgress([planned("EL115")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { EL115: "md-english-free" }));
    expect(flatten(free.courseGroups).find((g) => g.id === "md-english-free")?.completedCredits).toBe(3);
    const ge = calculateGraduationProgress([planned("CMM124"), planned("CMM126")], p);
    expect(flatten(ge.courseGroups).find((g) => g.id === "md-english-ge-world")?.completedCredits).toBe(3);
    expect(ge.completedCredits).toBe(3);
  });

  it("keeps Area Studies' three own129-credit structures and compulsory lists separate", () => {
    for (const [id, suffix, count, required, majorCredits] of [
      ["liberal-arts-28fa620e3bc7", "sea", 133, 20, 27],
      ["liberal-arts-81964240d9cf", "russia", 76, 27, 39],
      ["liberal-arts-69c9bff03f01", "korea", 69, 24, 39],
    ] as const) {
      const p = program(id);
      expect(p.curriculumYear).toBe("2566");
      expect(p.totalCredits).toBe(129);
      expect(p.courseList?.courses).toHaveLength(count);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(required);
      expect(p.requirementGroups?.find((g) => g.id === `area-${suffix}-compulsory`)?.requiredCredits).toBe(majorCredits);
      expect(p.requirementGroups?.find((g) => g.id === `area-${suffix}-free`)?.requiredCredits).toBe(12);
      expect(p.courseList?.courses.filter((c) => c.code?.endsWith("561"))).toEqual([
        expect.objectContaining({ credits: 3, category: "elective" }),
      ]);
    }
    expect(program("liberal-arts-81964240d9cf").courseList?.courses.find((c) => c.code === "RU171")?.nameEn).toBe("Russian for Area studies 1");
    expect(program("liberal-arts-69c9bff03f01").courseList?.courses.find((c) => c.code === "KS492")?.nameTh).toBe("การแปลภาษาเกาหลีเป็นภาษาไทย");
  });

  it("does not combine different Area Studies language sequences", () => {
    const p = program("liberal-arts-28fa620e3bc7");
    const mixed = calculateGraduationProgress(["CH171", "AS174", "SE271", "SE272", "SE373", "SE374"].map((c) => planned(c)), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "area-sea-ge-language")?.completedCredits).toBe(3);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "area-sea-language")?.completedCredits).toBe(6);
    const complete = calculateGraduationProgress(["CH171", "CH172", "SE271", "SE272", "SE371", "SE372"].map((c) => planned(c)), p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "area-sea-ge-language")?.status).toBe("completed");
    expect(flatten(complete.courseGroups).find((g) => g.id === "area-sea-language")?.status).toBe("completed");
  });

  it("enforces Area Studies' conditional Malay/Indonesian free-elective exclusion", () => {
    const p = program("liberal-arts-28fa620e3bc7");
    for (const [main, outside] of [
      [["SE277", "SE278", "SE377", "SE378"], ["SE283", "SE284"]],
      [["SE283", "SE284", "SE383", "SE384"], ["SE277", "SE278"]],
    ]) {
      const blocked = calculateGraduationProgress([...main, ...outside].map((c) => planned(c)), p, null, null, null, {}, null,
        assignmentsFor(p.id, Object.fromEntries(outside.map((c) => [c, "area-sea-free"]))));
      expect(flatten(blocked.courseGroups).find((g) => g.id === "area-sea-free")?.completedCredits).toBe(0);
      expect(blocked.completedCredits).toBe(12);
    }
    const allowed = calculateGraduationProgress(["SE271", "SE272", "SE371", "SE372", "SE283"].map((c) => planned(c)), p, null, null, null, {}, null,
      assignmentsFor(p.id, { SE283: "area-sea-free" }));
    expect(flatten(allowed.courseGroups).find((g) => g.id === "area-sea-free")?.completedCredits).toBe(3);
  });

  it("includes all four BC2566 majors with their own132-credit structure", () => {
    const entries = [
      ["liberal-arts-6b72ecfbffe7", "english", "EB", 153],
      ["liberal-arts-4c617d4ab779", "chinese", "CB", 74],
      ["liberal-arts-421ed5f7b08c", "japanese", "JB", 74],
      ["liberal-arts-831f11f1ecac", "korean", "KB", 74],
    ] as const;
    for (const [id, major, prefix, count] of entries) {
      const p = program(id);
      expect(p.curriculumYear).toBe("2566");
      expect(p.totalCredits).toBe(132);
      expect(p.courseList?.courses).toHaveLength(count);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(28);
      expect(p.courseList?.courses.find((c) => c.code === `${prefix}480`)?.credits).toBe(6);
      expect(p.courseList?.courses.find((c) => c.code === `${prefix}396`)?.credits).toBe(3);
      expect(p.requirementGroups?.find((g) => g.id === `bc-${major}-free`)?.requiredCredits).toBe(12);
      expect(p.courseList?.courses.some((c) => ["TU207", "CF301", "CIS103"].includes(c.code ?? ""))).toBe(false);
      for (const code of ["AH207", "ICF301", "CIS102", "TU122", "LAS101", "TU107"]) {
        expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(3);
      }
    }
  });

  it("allows BC English cross-major electives while preserving other majors' own pools", () => {
    const english = program("liberal-arts-6b72ecfbffe7");
    const chinese = program("liberal-arts-4c617d4ab779");
    const e = calculateGraduationProgress([planned("JB110")], english);
    expect(flatten(e.courseGroups).find((g) => g.id === "bc-english-electives")?.completedCredits).toBe(3);
    const c = calculateGraduationProgress([planned("JB110")], chinese);
    expect(flatten(c.courseGroups).find((g) => g.id === "bc-chinese-electives")?.completedCredits).toBe(0);
    expect(chinese.courseList?.courses.some((row) => row.code === "JB110")).toBe(false);
    expect(english.courseList?.courses.find((row) => row.code === "JB110")?.category).not.toBe("required");
  });

  it("requires six BC major electives even when five courses provide18 credits", () => {
    const p = program("liberal-arts-6b72ecfbffe7");
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["CB110", "CB111", "CB130", "CB131", "CB480"]), p);
    expect(result.requirements.find((r) => r.id === "bc-english-elective-count")?.status).not.toBe("completed");
    expect(flatten(result.courseGroups).find((g) => g.id === "bc-english-electives")?.status).not.toBe("completed");
    expect(p.courseList?.courses.find((c) => c.code === "EB391")?.nameEn).toBe("Business Project for Global Competitiveness");
    expect(p.courseList?.courses.find((c) => c.code === "EB490")?.nameEn).toBe("Business Research");
    expect(p.sourceNoteEn).toContain("Registrar swaps EB391/EB490");
  });

  it("applies BC's narrow TU100-level free-elective ban and retains non-TU GE options", () => {
    const p = program("liberal-arts-831f11f1ecac");
    const result = calculateGraduationProgress([planned("FR171"), planned("TU116")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { FR171: "bc-korean-free", TU116: "bc-korean-free" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "bc-korean-free")?.completedCredits).toBe(3);
    expect(p.sourceNoteEn).toContain("Korean KB110, optionally adding KB111 then KB210 then KB211");
  });

  it("uses Applied Thai Traditional Medicine's own53 compulsory courses and148-credit structure", () => {
    const p = program("medicine-d0fab11369a9");
    expect(p.totalCredits).toBe(148);
    expect(p.courseList?.courses).toHaveLength(62);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(53);
    expect(p.requirementGroups?.find((g) => g.id === "attm-foundation")?.requiredCredits).toBe(51);
    expect(p.requirementGroups?.find((g) => g.id === "attm-professional")?.requiredCredits).toBe(61);
    expect(p.courseList?.courses.find((c) => c.code === "MD082")?.nameEn).toContain("Emergency Medicine");
    expect(p.courseList?.courses.find((c) => c.code === "TA460")?.nameTh).not.toContain("สาธารณสุข");
    expect(p.courseList?.courses.find((c) => c.code === "TA460")?.nameEn).toContain("Professional skills");
    expect(p.courseList?.courses.every((c) => !/[\ue000-\uf8ff]/.test(c.nameTh ?? ""))).toBe(true);
  });

  it("preserves Applied Thai Traditional Medicine's foreign-language GE free-elective exception", () => {
    const p = program("medicine-d0fab11369a9");
    const assignments = assignmentsFor(p.id, { EL115: "attm-free", EL125: "attm-free" });
    const result = calculateGraduationProgress([planned("EL115"), planned("EL125")], p, null, null, null, {}, null, assignments);
    expect(flatten(result.courseGroups).find((g) => g.id === "attm-free")?.completedCredits).toBe(6);
    expect(p.sourceNoteEn).toContain("foreign-language GE");
    expect(p.requirementGroups?.find((g) => g.id === "attm-free")?.excludeCourseCodes ?? []).not.toContain("EL115");
  });

  it("retains Applied Thai Traditional Medicine's uncoded comprehensive exam and practice-hour conflict", () => {
    const p = program("medicine-d0fab11369a9");
    for (const code of ["TA420", "TA430", "TA440"]) expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(5);
    expect(p.sourceNoteEn).toContain("S in the professional comprehensive exam");
    expect(p.sourceNoteEn).toContain("GPA>=2");
    expect(p.sourceNoteEn).toContain("(1-12-2)");
    expect(p.sourceNoteEn).toContain("(0-10-5)");
    expect(p.courseList?.courses.find((c) => c.code === "TA490")?.category).toBe("elective");
  });

  it("restores Sports Coaching's missing foundation course and canonical same-cohort codes", () => {
    const p = program("allied-health-b256ecff5373");
    expect(p.courseList?.courses).toHaveLength(87);
    for (const code of ["BSC210", "BSC310", "SD263"]) expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({ credits: 3, category: "required" });
    for (const code of ["BSC211", "SN263"]) expect(p.courseList?.courses.find((c) => c.code === code)).toBeUndefined();
    expect(p.courseList?.courses.find((c) => c.code === "BSC232")).toMatchObject({ credits: 3, page: 10 });
    expect(p.courseList?.courses.find((c) => c.code === "BSC462")?.credits).toBe(6);
    expect(p.sourceNoteEn).toContain("at least360hours/semester");
  });

  it("requires all three Sports Coaching elective pools rather than one specialization", () => {
    const p = program("allied-health-b256ecff5373");
    expect(p.requirementGroups?.find((g) => g.id === "sports-coaching-coaching-options")?.requiredCredits).toBe(8);
    expect(p.requirementGroups?.find((g) => g.id === "sports-coaching-officiating")?.requiredCredits).toBe(8);
    expect(p.requirementGroups?.find((g) => g.id === "sports-coaching-fitness")?.requiredCredits).toBe(8);
    const progress = calculateGraduationProgress(["BSC370", "BSC371", "BSC372", "BSC373"].map((c) => planned(c, 2)), p);
    expect(progress.requirements.find((r) => r.id === "sports-coaching-coaching-options-required")?.status).toBe("completed");
    expect(progress.requirements.find((r) => r.id === "sports-coaching-officiating-required")?.status).toBe("missing");
    expect(progress.requirements.find((r) => r.id === "sports-coaching-fitness-required")?.status).toBe("missing");
  });

  it("checks Sports Coaching's five six-credit GE categories and retains eight sports choices", () => {
    const p = program("allied-health-b256ecff5373");
    expect(p.requirementGroups?.filter((g) => g.parentId === "sports-coaching-ge").every((g) => g.requiredCredits === 6)).toBe(true);
    const oneEach = calculateGraduationProgress(["TU233", "EL105", "SF101", "TU243", "CMM120"].map((c) => planned(c)), p);
    expect(oneEach.requirements.filter((r) => r.id.startsWith("sports-coaching-ge-")).every((r) => r.status === "missing")).toBe(true);
    expect(p.requirements?.find((r) => r.id === "sports-coaching-sports-required")?.requiredCourses).toBe(8);
    expect(p.courseList?.courses.find((c) => c.code === "CIS113")?.nameEn).toBe("ENGLISH FOR CAREERS");
    expect(p.courseList?.courses.find((c) => c.code === "BSC494")?.category).toBe("choice");
    expect(p.sourceNoteEn).toContain("no approved amendment");
  });

  it("uses Arts Administration's own2568 structure and all26 compulsory courses", () => {
    const p = program("fine-arts-45aec0bdff56");
    expect(p.curriculumYear).toBe("2568");
    expect(p.totalCredits).toBe(126);
    expect(p.courseList?.courses).toHaveLength(58);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(26);
    expect(p.courseList?.courses.find((c) => c.code === "TU101")?.page).toBe(14);
    expect(p.courseList?.courses.find((c) => c.code === "TU121")?.category).toBe("choice");
    for (const code of ["AAD231", "AAD232", "AAD331"]) expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "AAD541")?.credits).toBe(6);
    expect(p.sourceNoteEn).toContain("one-semester internship");
  });

  it("allows Arts Administration elective choices across areas without inventing a whole track", () => {
    const p = program("fine-arts-45aec0bdff56");
    const progress = calculateGraduationProgress([planned("AAD357"), planned("AAD377"), planned("AAD397")], p);
    expect(progress.requirements.find((r) => r.id === "arts-admin-options-required")?.status).toBe("completed");
    expect(flatten(progress.courseGroups).find((g) => g.id === "arts-admin-options")?.completedCredits).toBe(9);
  });

  it("checks all five own Arts Administration GE pools and rejects GE100 as free credits", () => {
    const p = program("fine-arts-45aec0bdff56");
    const progress = calculateGraduationProgress(["TU101", "TU102", "TU103", "TU241", "TU300"].map((c) => planned(c)), p);
    expect(progress.requirements.filter((r) => r.id.startsWith("arts-admin-ge-")).every((r) => r.status === "completed")).toBe(true);
    const assigned = calculateGraduationProgress([planned("TU101")], p, null, null, null, {}, null, assignmentsFor(p.id, { TU101: "arts-admin-free" }));
    expect(flatten(assigned.courseGroups).find((g) => g.id === "arts-admin-free")?.completedCredits).toBe(0);
  });

  it("keeps BBM international2569 separate from the Thai integrated management2566 curriculum", () => {
    const p = program("business-b3f8d2dc3445");
    expect(p.curriculumYear).toBe("2569");
    expect(p.totalCredits).toBe(120);
    expect(p.sourceDocument).toContain("BBM-International-2569");
    expect(p.courseList?.courses ?? []).toHaveLength(0);
    expect(p.requirements).toHaveLength(0);
    expect(p.focusOptions ?? []).toHaveLength(0);
    expect(p.requirementGroups?.find((g) => g.id === "bbm-data")?.requiredCredits).toBe(24);
    expect(p.sourceNoteEn).toContain("full approved curriculum");
    expect(calculateGraduationProgress([planned("BI201"), planned("BI411", 6)], p).completedCredits).toBe(0);
  });

  it("retains the own Thai integrated tables, fractional credits and program-set internship periods", () => {
    for (const [id, count] of [["business-b27c023992bb", 54], ["business-aa0e020f3dcd", 60]] as const) {
      const p = program(id);
      expect(p.totalCredits).toBe(120);
      expect(p.courseList?.courses).toHaveLength(count);
      expect(p.courseList?.courses.find((c) => c.code === "BI303")?.credits).toBe(1.5);
      expect(p.courseList?.courses.find((c) => c.code === "BI304")?.credits).toBe(1.5);
      expect(p.courseList?.courses.find((c) => c.code === "BI202")?.nameEn).toContain("Taxation");
      expect(p.courseList?.courses.find((c) => c.code === "BI305")?.nameEn).toContain("Data Analytic");
      expect(p.pathways).toHaveLength(5);
      expect(p.sourceNoteEn).toContain("period set by the program");
      expect(p.sourceNoteEn).toContain("approved ACC transfer");
    }
    expect(program("business-b27c023992bb").courseList?.courses.find((c) => c.code === "AI439")?.credits).toBe(6);
    expect(program("business-aa0e020f3dcd").courseList?.courses.find((c) => c.code === "BI411")?.credits).toBe(6);
    expect(program("business-aa0e020f3dcd").courseList?.courses.find((c) => c.code === "BI337")?.page).toBe(11);
  });

  it("requires one complete Thai integrated language sequence and all five GE categories", () => {
    const p = program("business-b27c023992bb");
    const mixed = calculateGraduationProgress(["BI151", "BI152", "BI161", "BI162"].map((c) => planned(c)), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "integrated-accounting-language")?.completedCredits).toBe(6);
    expect(mixed.requirements.find((r) => r.id === "integrated-accounting-language-required")?.status).toBe("missing");
    const complete = calculateGraduationProgress(["BI151", "BI152", "BI251", "BI252"].map((c) => planned(c)), p);
    expect(complete.requirements.find((r) => r.id === "integrated-accounting-language-required")?.status).toBe("completed");
    expect(p.requirements?.filter((r) => r.id.startsWith("integrated-accounting-ge-category-"))).toHaveLength(5);
  });

  it("keeps the outside integrated language alternative manual and requires four courses as well as12 credits", () => {
    const p = program("business-b27c023992bb");
    const path = "integrated-accounting-language-outside";
    const codes = ["JP211", "JP212", "JP311", "JP312"];
    const assignments = Object.fromEntries(codes.map((c) => [courseGroupAssignmentKey(p.id, path, null, c), "integrated-accounting-language"]));
    const twoCourses = calculateGraduationProgress(codes.slice(0, 2).map((c) => planned(c, 6)), p, null, null, path, {}, null, assignments);
    expect(flatten(twoCourses.courseGroups).find((g) => g.id === "integrated-accounting-language")?.status).toBe("missing");
    const fourCourses = calculateGraduationProgress(codes.map((c) => planned(c)), p, null, null, path, {}, null, assignments);
    expect(flatten(fourCourses.courseGroups).find((g) => g.id === "integrated-accounting-language")?.status).toBe("completed");
  });

  it("counts only one complete integrated management competency track", () => {
    const p = program("business-aa0e020f3dcd");
    const professional = "BI311 BI312 BI313 BI314 BI315 BI321 BI411 BI499".split(" ");
    const full = calculateGraduationProgress(plannedFromCatalog(p, professional), p);
    expect(flatten(full.courseGroups).find((g) => g.id === "integrated-management-competence")?.status).toBe("completed");
    const mixed = calculateGraduationProgress(plannedFromCatalog(p, ["BI311", "BI312", "BI313", "BI322", "BI323"]), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "integrated-management-competence")?.status).toBe("missing");
  });

  it("separates the123-credit Computer Science majors and restores complete primary table titles", () => {
    const cis = program("science-d0afe55df7c3");
    const applied = program("science-d91c46418b12");
    for (const p of [cis, applied]) {
      expect(p.totalCredits).toBe(123);
      expect(p.pathways.map((r) => r.totalCredits)).toEqual([123, 123]);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(35);
      expect(p.courseList?.courses.find((c) => c.code === "CS102")).toMatchObject({ page: 21, credits: 3, nameEn: "Problem Solving Basics and Computer Programming" });
      expect(p.courseList?.courses.find((c) => c.code === "CS301")).toMatchObject({ page: 19, nameEn: "Preparation for Senior Projects and Co-operative Education" });
      expect(p.courseList?.courses.find((c) => c.code === "CS390")).toMatchObject({ page: 30, credits: 3, nameEn: "Selected Topics in Multimedia Content Analysis" });
      expect(p.courseList?.courses.find((c) => c.code === "EL395")?.nameEn).toBe("Academic English and Study Skills 2");
    }
    expect(cis.courseList?.courses).toHaveLength(92);
    expect(applied.courseList?.courses).toHaveLength(93);
    expect(cis.courseList?.courses.find((c) => c.code === "CS221")?.category).toBe("required");
    expect(applied.courseList?.courses.find((c) => c.code === "CS233")?.category).toBe("required");
    expect(cis.courseList?.courses.some((c) => c.code === "CS216")).toBe(false);
    expect(applied.courseList?.courses.some((c) => c.code === "CS213")).toBe(false);
    expect(cis.courseList?.courses.find((c) => c.code === "CS361")?.category).not.toBe("required");
    expect(applied.courseList?.courses.find((c) => c.code === "CS372")?.category).not.toBe("required");
  });

  it("requires matching Computer Science project/co-op pairs instead of mixed unfinished routes", () => {
    for (const [id, prefix] of [["science-d0afe55df7c3", "cs-cis"], ["science-d91c46418b12", "cs-applied"]]) {
      const p = program(id);
      for (const [route, codes] of [[prefix + "-project", ["CS303", "CS403"]], [prefix + "-coop", ["CS304", "CS404"]]] as const) {
        const progress = calculateGraduationProgress(plannedFromCatalog(p, [...codes]), p, null, null, route);
        expect(flatten(progress.courseGroups).find((g) => g.id === prefix + "-project")?.completedCredits).toBe(6);
        expect(progress.requirements.find((r) => r.id === prefix + "-project-required")?.status).toBe("completed");
      }
      const mixed = calculateGraduationProgress(plannedFromCatalog(p, ["CS303", "CS404"]), p, null, null, prefix + "-project");
      expect(flatten(mixed.courseGroups).find((g) => g.id === prefix + "-project")?.completedCredits).toBe(2);
      expect(mixed.requirements.find((r) => r.id === prefix + "-project-required")?.missingCourseCodes).toEqual(["CS403"]);
    }
  });

  it("counts Computer Science GE choices once and keeps the stated grade and free-credit conditions", () => {
    const p = program("science-d0afe55df7c3");
    const route = "cs-cis-project";
    const alternatives = calculateGraduationProgress(plannedFromCatalog(p, ["TU103", "TU107", "TU201", "TU202", "TU301"]), p, null, null, route);
    expect(alternatives.completedCredits).toBe(6);
    const free = calculateGraduationProgress(plannedFromCatalog(p, ["CS224", "CS341"]), p, null, null, route);
    expect(flatten(free.courseGroups).find((g) => g.id === "cs-cis-free")?.completedCredits).toBe(6);
    const assignment = { [courseGroupAssignmentKey(p.id, route, null, "TU103")]: "cs-cis-free" };
    const rejected = calculateGraduationProgress([planned("TU103")], p, null, null, route, {}, null, assignment);
    expect(flatten(rejected.courseGroups).find((g) => g.id === "cs-cis-free")?.completedCredits).toBe(0);
    expect(p.sourceNoteEn).toContain("CS101/102/111");
    expect(p.sourceNoteEn).toContain("retakes");
  });

  it("uses Chemistry's132 own degree rows with complete sequence and wrapped titles", () => {
    const p = program("science-f81ce3e8299f");
    expect(p.totalCredits).toBe(131);
    expect(p.pathways.map((r) => r.totalCredits)).toEqual([131, 131]);
    expect(p.courseList?.courses).toHaveLength(132);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(40);
    expect(p.courseList?.courses.find((c) => c.code === "SC127")).toMatchObject({ nameEn: "Principles of Chemistry 2", credits: 3 });
    expect(p.courseList?.courses.find((c) => c.code === "CM331")?.nameEn).toBe("Physical Chemistry 3");
    expect(p.courseList?.courses.find((c) => c.code === "CM428")?.nameTh).toBe("เคมีวิเคราะห์เชิงประยุกต์สำหรับการวิเคราะห์ตัวอย่างอาหาร และสิ่งแวดล้อม");
    expect(p.courseList?.courses.find((c) => c.code === "CS104")).toMatchObject({ credits: 3, page: 22, nameEn: "Introduction to Computer Programming Using Python" });
    for (const code of ["CM206", "CM207", "CM296", "SC123", "CM389"]) expect(p.courseList?.courses.some((c) => c.code === code)).toBe(false);
  });

  it("separates Chemistry's regular skills plan from the six-credit professional experience", () => {
    const p = program("science-f81ce3e8299f");
    for (const [route, codes] of [["chemistry-regular", ["CM492", "BT282", "BT284"]], ["chemistry-professional", ["CM493"]]] as const) {
      const progress = calculateGraduationProgress(plannedFromCatalog(p, [...codes]), p, null, null, route);
      expect(flatten(progress.courseGroups).find((g) => g.id === "chemistry-skills")?.completedCredits).toBe(6);
      expect(progress.requirements.find((r) => r.id === "chemistry-skills-required")?.status).toBe("completed");
    }
    const wrong = calculateGraduationProgress(plannedFromCatalog(p, ["CM493"]), p, null, null, "chemistry-regular");
    expect(flatten(wrong.courseGroups).find((g) => g.id === "chemistry-skills")?.completedCredits).toBe(0);
    expect(p.sourceNoteEn).toContain("450hours");
  });

  it("requires all five Chemistry GE categories and allows non-GE100 cross-disciplinary free electives", () => {
    const p = program("science-f81ce3e8299f");
    const route = "chemistry-regular";
    const progress = calculateGraduationProgress(plannedFromCatalog(p, ["TU109", "CIS105", "TU201", "TU100"]), p, null, null, route);
    expect(progress.completedCredits).toBe(9);
    for (const id of ["chemistry-entrepreneur-required", "chemistry-wellbeing-required", "chemistry-service-required"]) {
      expect(progress.requirements.find((r) => r.id === id)?.status).toBe("completed");
    }
    const assignment = Object.fromEntries(["CN101", "CS100"].map((code) => [courseGroupAssignmentKey(p.id, route, null, code), "chemistry-free"]));
    const free = calculateGraduationProgress(plannedFromCatalog(p, ["CN101", "CS100"]), p, null, null, route, {}, null, assignment);
    expect(flatten(free.courseGroups).find((g) => g.id === "chemistry-free")?.completedCredits).toBe(3);
    expect(free.courseProgress.find((c) => c.code === "CN101")?.primaryGroupId).not.toBe("chemistry-free");
  });

  it("uses Biotechnology's own111 degree rows and fixes page-spanning credit errors", () => {
    const p = program("science-9c9a707faab9");
    expect(p.totalCredits).toBe(134);
    expect(p.pathways.map((r) => r.totalCredits)).toEqual([134, 134, 134, 134]);
    expect(p.courseList?.courses).toHaveLength(111);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(42);
    expect(p.courseList?.courses.find((c) => c.code === "BT426")).toMatchObject({ credits: 2, page: 20, nameEn: "Biological Control" });
    expect(p.courseList?.courses.find((c) => c.code === "BT466")).toMatchObject({ credits: 3, page: 24, nameEn: "Selected Topics in Biotechnology" });
    expect(p.courseList?.courses.find((c) => c.code === "BT207")).toMatchObject({ page: 22, category: "elective", nameEn: "Techniques for Microbiological Assay" });
    for (const code of ["MA219", "BT281", "BT353", "BT354"]) expect(p.courseList?.courses.some((c) => c.code === code)).toBe(false);
    expect(p.sourceNoteEn).toContain("PDFp83 says138");
  });

  it("keeps Biotechnology's four track sets separate and counts GE/statistics alternatives once", () => {
    const p = program("science-9c9a707faab9");
    for (const route of p.pathways) {
      const fixed = route.requirements?.find((r) => r.id === "biotech-track-required")?.courseCodes ?? [];
      expect(fixed).toHaveLength(route.id === "biotech-industrial" ? 9 : 6);
      const progress = calculateGraduationProgress(plannedFromCatalog(p, fixed), p, null, null, route.id);
      expect(flatten(progress.courseGroups).find((g) => g.id === "biotech-track")?.completedCredits).toBe(18);
      expect(progress.requirements.find((r) => r.id === "biotech-track-required")?.status).toBe("completed");
    }
    const alternatives = calculateGraduationProgress(plannedFromCatalog(p, ["TU201", "TU202", "TU100", "TU200", "ST338", "ST431"]), p, null, null, "biotech-plant");
    expect(alternatives.completedCredits).toBe(9);
  });

  it("restricts Biotechnology outside electives to300/400 levels while keeping listed BT200 options", () => {
    const p = program("science-9c9a707faab9");
    const route = "biotech-industrial";
    for (const [code, accepted] of [["BT207", true], ["CS210", false], ["CS310", true], ["CS410", true], ["CS510", false]] as const) {
      const assignment = { [courseGroupAssignmentKey(p.id, route, null, code)]: "biotech-additional" };
      const progress = calculateGraduationProgress([planned(code, code === "BT207" ? 2 : 3)], p, null, null, route, {}, null, assignment);
      expect(flatten(progress.courseGroups).find((g) => g.id === "biotech-additional")?.completedCredits).toBe(accepted ? (code === "BT207" ? 2 : 3) : 0);
    }
    const assignments = { [courseGroupAssignmentKey(p.id, route, null, "BT116")]: "biotech-free" };
    const progress = calculateGraduationProgress([planned("BT116")], p, null, null, route, {}, null, assignments);
    expect(flatten(progress.courseGroups).find((g) => g.id === "biotech-free")?.completedCredits).toBe(0);
    expect(progress.completedCredits).toBe(3);
  });

  it("uses Materials Science's135-credit elective and minimum138-credit approved-minor routes", () => {
    const p = program("science-298d63ce0961");
    expect(p.totalCredits).toBeNull();
    expect(p.pathways.map((r) => r.totalCredits)).toEqual([135, 138]);
    expect(p.courseList?.courses).toHaveLength(71);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(41);
    for (const code of ["TU201", "TU202", "TU209", "TU301"]) expect(p.courseList?.courses.find((c) => c.code === code)?.category).toBe("choice");
    expect(p.courseList?.courses.find((c) => c.code === "SC120")).toMatchObject({ category: "required", page: 12 });
    expect(p.courseList?.courses.find((c) => c.code === "SC171")).toMatchObject({ nameTh: "ปฏิบัติการเคมี 1", nameEn: "Chemistry Laboratory 1", credits: 1, page: 12 });
    expect(p.courseList?.courses.find((c) => c.code === "MA313")?.nameEn).toBe("Ordinary Differential Equation");
    expect(p.courseList?.courses.find((c) => c.code === "MR396")).toMatchObject({ nameTh: "การฝึกงาน", credits: 1 });
  });

  it("allows unused Materials wellbeing choices in the separate GEpart2 block without double counting", () => {
    const p = program("science-298d63ce0961");
    const route = "materials-electives";
    const codes = ["TU201", "TU202", "TU209", "TU301"];
    const automatic = calculateGraduationProgress(plannedFromCatalog(p, codes), p, null, null, route);
    expect(automatic.completedCredits).toBe(3);
    const assignments = Object.fromEntries(codes.slice(1).map((c) => [courseGroupAssignmentKey(p.id, route, null, c), "materials-ge-additional"]));
    const separate = calculateGraduationProgress(plannedFromCatalog(p, codes), p, null, null, route, {}, null, assignments);
    expect(separate.completedCredits).toBe(12);
    expect(flatten(separate.courseGroups).find((g) => g.id === "materials-ge-additional")?.completedCredits).toBe(9);
  });

  it("separates Materials electives from an approved minor and applies the stated TU100–156 free-credit ban", () => {
    const p = program("science-298d63ce0961");
    const codes = ["MR208", "MR338", "MR339", "MR341"];
    const elective = calculateGraduationProgress(plannedFromCatalog(p, codes), p, null, null, "materials-electives");
    expect(flatten(elective.courseGroups).find((g) => g.id === "materials-options")?.completedCredits).toBe(12);
    const minor = calculateGraduationProgress(plannedFromCatalog(p, codes), p, null, null, "materials-minor");
    expect(flatten(minor.courseGroups).find((g) => g.id === "materials-options")?.requiredCredits).toBe(15);
    expect(flatten(minor.courseGroups).find((g) => g.id === "materials-options")?.completedCredits).toBe(0);
    const assignments = { [courseGroupAssignmentKey(p.id, "materials-electives", null, "TU122")]: "materials-free" };
    const rejectedFree = calculateGraduationProgress([planned("TU122")], p, null, null, "materials-electives", {}, null, assignments);
    expect(flatten(rejectedFree.courseGroups).find((g) => g.id === "materials-free")?.completedCredits).toBe(0);
    // It remains eligible in the separate2566 GEpart2 block.
    expect(rejectedFree.completedCredits).toBe(3);
    expect(p.sourceNoteEn).toContain("actual complete structure may require more");
  });

  it("uses Management Mathematics' own 121-credit structure and corrected course cells", () => {
    const p = program("science-235f368e8457");
    expect(p.totalCredits).toBe(121);
    expect(p.courseList?.courses).toHaveLength(54);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(37);
    expect(p.courseList?.courses.find((c) => c.code === "MMA341")).toMatchObject({ credits: 3, page: 11, nameTh: "ระเบียบวิธีวิจัยสำหรับคณิตศาสตร์การจัดการ" });
    expect(p.courseList?.courses.find((c) => c.code === "MMA330")?.nameEn).toBe("Applied Python Programming for Data Analytics and Visualization");
    expect(p.courseList?.courses.find((c) => c.code === "MMA310")?.nameEn).toBe("Operations Research for Management 2");
    expect(p.courseList?.courses.find((c) => c.code === "MMA440")?.nameTh).toBe("โครงงาน 2");
    expect(p.courseList?.courses.some((c) => c.code === "LAS104")).toBe(false);
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(121);
  });

  it("keeps zero-credit MMA150 compulsory and makes TU201/TU202 alternatives", () => {
    const p = program("science-235f368e8457");
    const fixed = p.requirements.find((r) => r.id === "management-math-fixed-required")?.courseCodes ?? [];
    const missing = calculateGraduationProgress(plannedFromCatalog(p, fixed.filter((c) => c !== "MMA150")), p);
    expect(missing.requirements.find((r) => r.id === "management-math-fixed-required")?.missingCourseCodes).toEqual(["MMA150"]);
    const complete = calculateGraduationProgress(plannedFromCatalog(p, fixed), p);
    expect(complete.requirements.find((r) => r.id === "management-math-fixed-required")?.status).toBe("completed");
    expect(complete.completedCredits).toBe(52);
    const alternatives = calculateGraduationProgress(plannedFromCatalog(p, ["TU201", "TU202"]), p);
    expect(alternatives.completedCredits).toBe(3);
    expect(alternatives.requirements.find((r) => r.id === "management-math-ge-choice-required")?.status).toBe("completed");
  });

  it("allows Management Mathematics' two listed elective pools and rejects GE100 free credits", () => {
    const p = program("science-235f368e8457");
    const choices = calculateGraduationProgress(plannedFromCatalog(p, ["MMA318", "MMA326", "MMA328", "MMA336", "BAS441"]), p);
    expect(flatten(choices.courseGroups).find((g) => g.id === "management-math-options")?.status).toBe("completed");
    const bad = calculateGraduationProgress([planned("TU122")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { TU122: "management-math-free" }));
    expect(bad.completedCredits).toBe(0);
  });

  it("separates the regular Statistics and special Data Analytics compulsory sets", () => {
    const regular = program("science-d8882ff5dcad");
    const special = program("science-b54a1bd8bfa1");
    for (const p of [regular, special]) {
      expect(p.totalCredits).toBe(124);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(28);
      expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(124);
    }
    expect(regular.requirements.find((r) => r.id === "stats-statistics-program-required")?.courseCodes).toContain("CS103");
    expect(regular.courseList?.courses.some((c) => c.code === "EL202")).toBe(false);
    expect(special.requirements.find((r) => r.id === "stats-data-analytics-program-required")?.courseCodes).toContain("EL202");
    expect(special.courseList?.courses.some((c) => c.code === "CS103")).toBe(false);
    expect(regular.courseList?.courses.find((c) => c.code === "ST422")?.category).toBe("required");
    expect(special.courseList?.courses.find((c) => c.code === "ST422")?.category).not.toBe("required");
    expect(special.courseList?.courses.find((c) => c.code === "ST271")?.category).toBe("required");
    expect(regular.courseList?.courses.some((c) => c.code === "ST271")).toBe(false);
  });

  it("checks Statistics elective credits by level and Data Analytics' separate minor pool", () => {
    const regular = program("science-d8882ff5dcad");
    const low = calculateGraduationProgress(plannedFromCatalog(regular, ["ST333", "ST246"]), regular);
    expect(flatten(low.courseGroups).find((g) => g.id === "stats-statistics-options-low")?.completedCredits).toBe(4);
    expect(flatten(low.courseGroups).find((g) => g.id === "stats-statistics-options-low")?.status).toBe("missing");
    const enough = calculateGraduationProgress(plannedFromCatalog(regular, ["ST333", "ST246", "ST247"]), regular);
    expect(flatten(enough.courseGroups).find((g) => g.id === "stats-statistics-options-low")?.status).toBe("completed");
    expect(flatten(enough.courseGroups).find((g) => g.id === "stats-statistics-options-high")?.status).toBe("missing");
    const special = program("science-b54a1bd8bfa1");
    const minor = calculateGraduationProgress(plannedFromCatalog(special, ["ST246", "ST247", "ST336", "ST337", "ST346"]), special);
    expect(flatten(minor.courseGroups).find((g) => g.id === "stats-data-analytics-minor")?.completedCredits).toBe(15);
    expect(flatten(minor.courseGroups).find((g) => g.id === "stats-data-analytics-options")?.completedCredits).toBe(0);
  });

  it("rejects Statistics' explicit degree-credit exclusions even with manual assignments", () => {
    for (const [id, key] of [["science-d8882ff5dcad", "statistics"], ["science-b54a1bd8bfa1", "data-analytics"]]) {
      const p = program(id);
      expect(p.nonCreditCourseCodes).toHaveLength(15);
      const bad = calculateGraduationProgress([planned("ST216"), planned("ST338"), planned("MA216"), planned("BA204")], p,
        null, null, null, {}, null, assignmentsFor(p.id, { ST216: `stats-${key}-free`, ST338: `stats-${key}-minor`, MA216: `stats-${key}-free`, BA204: `stats-${key}-free` }));
      expect(bad.completedCredits).toBe(0);
      expect(p.courseList?.courses.some((c) => c.code === "ST216")).toBe(false);
    }
  });

  it("uses the Actuarial bachelor core and one elective at each required level", () => {
    const p = program("science-1afa0b6ba00a");
    expect(p.totalCredits).toBe(120);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(32);
    expect(p.requirements.find((r) => r.id === "actuarial-core-required")?.courseCodes).toEqual(["CS240", "SC101", "SC301", "EL395"]);
    expect(p.courseList?.courses.find((c) => c.code === "EL295")?.category).not.toBe("required");
    const wrongLevel = calculateGraduationProgress(plannedFromCatalog(p, ["ASC426", "ASC436", "ASC456"]), p);
    expect(flatten(wrongLevel.courseGroups).find((g) => g.id === "actuarial-options-200")?.status).toBe("missing");
    expect(flatten(wrongLevel.courseGroups).find((g) => g.id === "actuarial-options-300")?.status).toBe("missing");
    const enough = calculateGraduationProgress(plannedFromCatalog(p, ["ASC216", "ASC397", "ST438"]), p);
    expect(flatten(enough.courseGroups).find((g) => g.id === "actuarial-options")?.completedCredits).toBe(9);
    expect(p.courseList?.courses.find((c) => c.code === "ASC397")?.credits).toBe(3);
    const ge = calculateGraduationProgress(plannedFromCatalog(p, ["TU101", "TU109", "TU108", "TU201", "EL295"]), p);
    expect(flatten(ge.courseGroups).find((g) => g.id === "actuarial-ge")?.completedCredits).toBe(9);
  });

  it("uses complete own structures for the five remaining Engineering degrees", () => {
    for (const [id, key, year, total, fixed] of [["engineering-0edafac2c4cc", "computer", "2566", 146, 52],
      ["engineering-8a2ea443305a", "industrial", "2566", 145, 69], ["engineering-e3e243fa0933", "chemical", "2566", 150, 74],
      ["engineering-b2d5e011e2d2", "ebm", "2568", 147, 79], ["engineering-06520564d4d4", "ipen", "2566", 152, 81]] as const) {
      const p = program(id);
      expect(p.curriculumYear).toBe(year);
      expect(p.totalCredits).toBe(total);
      expect(p.requirementGroups?.find((g) => g.id === `eng-${key}-fixed`)?.requiredCredits).toBe(fixed);
      for (const route of p.pathways) {
        expect(route.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(total);
      }
      const forbidden = calculateGraduationProgress([planned("TU101"), planned("MA111")], p, null, null, null, {}, null,
        assignmentsFor(p.id, { TU101: `eng-${key}-free`, MA111: `eng-${key}-free` }));
      expect(flatten(forbidden.courseGroups).find((g) => g.id === `eng-${key}-free`)?.completedCredits).toBe(0);
    }
  });

  it("corrects plain and wrapped Engineering training credit cells", () => {
    for (const [id, code, credits] of [["engineering-0edafac2c4cc", "TU106", 3], ["engineering-8a2ea443305a", "IE390", 1],
      ["engineering-e3e243fa0933", "CHE382", 1], ["engineering-06520564d4d4", "EI424", 9]] as const) {
      expect(program(id).courseList?.courses.find((c) => c.code === code)?.credits, code).toBe(credits);
    }
    const ebm = program("engineering-b2d5e011e2d2");
    expect(ebm.courseList?.courses.find((c) => c.code === "CE445")).toMatchObject({ page: 13, credits: 3, category: "required" });
    expect(ebm.requirements.find((r) => r.id === "eng-ebm-fixed-required")?.courseCodes).toContain("CE445");
  });

  it("keeps Computer Engineering's three complete16-credit routes distinct", () => {
    const p = program("engineering-0edafac2c4cc");
    expect(p.pathways.map((r) => r.id)).toEqual(["eng-computer-project", "eng-computer-cooperative", "eng-computer-research"]);
    const mixed = calculateGraduationProgress(plannedFromCatalog(p, ["CN401", "CN402", "CN403"]), p, null, null, "eng-computer-cooperative");
    expect(mixed.requirements.find((r) => r.id === "eng-computer-route-fixed-required")?.status).toBe("missing");
    expect(flatten(mixed.courseGroups).find((g) => g.id === "eng-computer-route-fixed")?.completedCredits).toBe(4);
    const noMethod = calculateGraduationProgress(plannedFromCatalog(p, ["CN471", "CN472"]), p, null, null, "eng-computer-research");
    expect(noMethod.requirements.find((r) => r.id === "eng-computer-route-fixed-required")?.status).toBe("missing");
    const method = calculateGraduationProgress(plannedFromCatalog(p, ["CN471", "CN472", "CN473"]), p, null, null, "eng-computer-research");
    expect(method.requirements.find((r) => r.id === "eng-computer-route-fixed-required")?.status).toBe("completed");
    expect(method.completedCredits).toBe(10);
    expect(p.courseList?.courses.some((c) => ["CN391", "CN392"].includes(c.code ?? ""))).toBe(false);
  });

  it("keeps Industrial and Chemical Engineering's alternative15-credit blocks separate", () => {
    const ie = program("engineering-8a2ea443305a");
    const coop = calculateGraduationProgress(plannedFromCatalog(ie, ["IE486", "IE487"]), ie, null, null, "eng-industrial-cooperative");
    expect(flatten(coop.courseGroups).find((g) => g.id === "eng-industrial-route-fixed")?.completedCredits).toBe(12);
    expect(flatten(coop.courseGroups).find((g) => g.id === "eng-industrial-route-options")?.requiredCredits).toBe(3);
    const che = program("engineering-e3e243fa0933");
    expect(che.pathways).toHaveLength(3);
    const internship = calculateGraduationProgress(plannedFromCatalog(che, ["CHE596", "CHE597"]), che, null, null, "eng-chemical-internship");
    expect(flatten(internship.courseGroups).find((g) => g.id === "eng-chemical-route-fixed")?.completedCredits).toBe(9);
    expect(flatten(internship.courseGroups).find((g) => g.id === "eng-chemical-route-options")?.requiredCredits).toBe(6);
    expect(che.pathways.find((r) => r.id === "eng-chemical-minor")?.requirementGroups?.find((g) => g.id === "eng-chemical-route-options")?.excludeCoursePrefixes).toEqual(["CHE"]);
  });

  it("uses whole9-credit EBM and iPEN routes and keeps zero-credit seminars compulsory", () => {
    for (const [id, key, internship, seminar] of [["engineering-b2d5e011e2d2", "ebm", "DE499", "CE490"],
      ["engineering-06520564d4d4", "ipen", "EI424", "EI401"]] as const) {
      const p = program(id);
      const completed = calculateGraduationProgress(plannedFromCatalog(p, [internship]), p, null, null, `eng-${key}-internship`);
      expect(completed.completedCredits).toBe(9);
      expect(completed.requirements.find((r) => r.id === `eng-${key}-route-fixed-required`)?.status).toBe("completed");
      const fixed = p.requirements.find((r) => r.id === `eng-${key}-fixed-required`)?.courseCodes ?? [];
      expect(fixed).toContain(seminar);
      const missing = calculateGraduationProgress(plannedFromCatalog(p, fixed.filter((c) => c !== seminar)), p);
      expect(missing.requirements.find((r) => r.id === `eng-${key}-fixed-required`)?.status).toBe("missing");
    }
  });

  it("uses Landscape Architecture's 138/144 routes and its full-PDF minor pools", () => {
    for (const id of ["architecture-d79a1314fa9c", "architecture-3f94fcf66732"]) {
      const p = program(id);
      expect(p.totalCredits).toBeNull();
      expect(p.pathways.map((r) => r.totalCredits)).toEqual([138, 144, 144, 144]);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(37);
      expect(p.courseList?.courses.find((c) => c.code === "LN333")).toMatchObject({ page: 10, credits: 1, category: "required" });
      expect(p.courseList?.courses.find((c) => c.code === "LN342")?.category).toBe("elective");
      for (const route of p.pathways) expect(route.requirementGroups?.filter((g) => !g.parentId)
        .reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(route.totalCredits);
      const mixed = plannedFromCatalog(p, ["AR272", "AR273", "LN241", "IA351", "LN342"]);
      const elective = calculateGraduationProgress(mixed, p, null, null, "landscape-elective");
      expect(flatten(elective.courseGroups).find((g) => g.id === "landscape-optional")?.status).toBe("completed");
      const minor = calculateGraduationProgress(mixed, p, null, null, "landscape-minor-digital");
      expect(flatten(minor.courseGroups).find((g) => g.id === "landscape-optional")?.completedCredits).toBe(6);
      expect(flatten(minor.courseGroups).find((g) => g.id === "landscape-optional")?.status).toBe("missing");
      expect(p.sourceNoteEn).toContain("substitutes LAS101 for EL105");
    }
    const interior = program("architecture-d1c46a5172a3");
    expect(interior.totalCredits).toBeNull();
    expect(interior.pathways.map((r) => r.totalCredits)).toEqual([138, 144]);
  });

  it("uses the own2566 Psychology139, Geography138 and Thai135 structures", () => {
    for (const [id, total, fixed] of [["liberal-arts-977aa64a2d84", 139, 18], ["liberal-arts-222fca763f79", 138, 19], ["liberal-arts-8ad7d1ab227d", 135, 16]] as const) {
      const p = program(id);
      expect(p.curriculumYear).toBe("2566");
      expect(p.totalCredits).toBe(total);
      expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(total);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(fixed);
    }
  });

  it("keeps the Psychology outsider minor out of compulsory degree courses", () => {
    const p = program("liberal-arts-977aa64a2d84");
    expect(p.courseList?.courses.find((c) => c.code === "PY211")).toMatchObject({ category: "choice", page: 14 });
    expect(p.courseList?.courses.find((c) => c.code === "PY250")).toMatchObject({ category: "elective", page: 16 });
    expect(p.courseList?.courses.find((c) => c.code === "PY361")).toMatchObject({ category: "elective", page: 16 });
    expect(p.courseList?.courses.find((c) => c.code === "PY201")?.credits).toBe(4);
    const choices = calculateGraduationProgress(plannedFromCatalog(p, ["PY210", "PY211", "PY310", "PY320", "PY330"]), p);
    expect(flatten(choices.courseGroups).find((g) => g.id === "arts-psychology-designated")?.completedCredits).toBe(9);
    expect(choices.completedCredits).toBe(9);
    expect(p.sourceNoteEn).toContain("four departments/majors, not faculties");
  });

  it("limits Psychology general200-level courses across manual degree assignments", () => {
    const p = program("liberal-arts-977aa64a2d84");
    const automatic = calculateGraduationProgress(plannedFromCatalog(p, ["PY250", "PY251", "PY252", "PY253"]), p);
    expect(automatic.completedCredits).toBe(3);
    expect(flatten(automatic.courseGroups).find((g) => g.id === "arts-psychology-options")?.completedCredits).toBe(3);
    const split = calculateGraduationProgress(plannedFromCatalog(p, ["PY250", "PY251"]), p, null, null, null, {}, null,
      assignmentsFor(p.id, { PY250: "arts-psychology-free", PY251: "arts-psychology-minor" }));
    expect(split.completedCredits).toBe(3);
    expect(flatten(split.courseGroups).filter((g) => ["arts-psychology-free", "arts-psychology-minor"].includes(g.id))
      .reduce((n, g) => n + g.completedCredits, 0)).toBe(3);
    const earlierPlanned = { ...planned("PY250"), progressStatus: "planned" as const };
    const complete = calculateGraduationProgress([earlierPlanned, planned("PY251")], p);
    expect(complete.completedCredits).toBe(3);
    expect(complete.plannedCredits).toBe(0);
  });

  it("separates Geography skills routes and excludes internship from major choices", () => {
    const p = program("liberal-arts-222fca763f79");
    expect(p.pathways).toHaveLength(2);
    const courses = plannedFromCatalog(p, ["GE215", "GE216", "GE225", "GE226", "GE235", "GE335", "GE336", "GE337"]);
    const concepts = calculateGraduationProgress(courses, p, null, null, "arts-geography-concepts");
    expect(flatten(concepts.courseGroups).find((g) => g.id === "arts-geography-concepts")?.status).toBe("missing");
    expect(concepts.requirements.find((r) => r.id === "arts-geography-physical-minimum")?.status).toBe("completed");
    const gis = calculateGraduationProgress(courses, p, null, null, "arts-geography-gis");
    expect(flatten(gis.courseGroups).find((g) => g.id === "arts-geography-gis")?.requiredCredits).toBe(18);
    expect(flatten(gis.courseGroups).find((g) => g.id === "arts-geography-gis")?.status).toBe("missing");
    const internship = calculateGraduationProgress(plannedFromCatalog(p, ["GE345"]), p);
    expect(flatten(internship.courseGroups).find((g) => g.id === "arts-geography-major")?.completedCredits).toBe(0);
    expect(flatten(internship.courseGroups).find((g) => g.id === "arts-geography-minor")?.completedCredits).toBe(3);
    const ge = calculateGraduationProgress([planned("TU151"), planned("TU152")], p);
    expect(ge.requirements.find((r) => r.id === "arts-geography-ge-science")?.status).toBe("completed");
  });

  it("uses both Thai designated pools and rejects non-native-only offerings", () => {
    const p = program("liberal-arts-8ad7d1ab227d");
    expect(p.courseList?.courses).toHaveLength(61);
    expect(p.courseList?.courses.some((c) => c.code === "TH228")).toBe(false);
    const alternatives = calculateGraduationProgress(plannedFromCatalog(p, ["TH213", "TH223", "TH233", "TH483", "TH493"]), p);
    expect(alternatives.completedCredits).toBe(6);
    const bad = calculateGraduationProgress([planned("TH228"), planned("TH348")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { TH228: "arts-thai-free", TH348: "arts-thai-options" }));
    expect(bad.completedCredits).toBe(0);
    expect(p.requirementGroups?.find((g) => g.id === "arts-thai-options")?.requiredCourses).toBe(11);
    expect(p.sourceNoteEn).toContain("specialized81");
  });

  it("uses separate fixed-course sets for all eleven BA2566 Liberal Arts majors", () => {
    const cases = [
      ["liberal-arts-8e37fb1c42a4", "library", 36], ["liberal-arts-b42aa900c0fd", "history", 12],
      ["liberal-arts-6a70bc7c6bed", "philosophy", 27], ["liberal-arts-90540509ff0b", "linguistics", 18],
      ["liberal-arts-a4291acb15dc", "english-literature", 33], ["liberal-arts-43cc85713261", "spanish", 33],
      ["liberal-arts-ec60440f1cca", "french", 39], ["liberal-arts-f13020534c8d", "german", 39],
      ["liberal-arts-8f64c8307690", "russian", 36], ["liberal-arts-9604ae2ce2f5", "chinese", 36],
      ["liberal-arts-4c0d36eacc5d", "japanese", 45],
    ] as const;
    for (const [id, key, credits] of cases) {
      const p = program(id);
      expect(p.totalCredits, id).toBe(138);
      expect(p.curriculumYear, id).toBe("2566");
      expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0), id).toBe(138);
      expect(p.requirementGroups?.find((g) => g.id === `arts-${key}-fixed`)?.requiredCredits, id).toBe(credits);
      expect(p.requirements.find((r) => r.id === `arts-${key}-core-required`)?.courseCodes).toHaveLength(7);
    }
    const library = program("liberal-arts-8e37fb1c42a4");
    expect(library.courseList?.courses.some((c) => c.code === "FR070")).toBe(false);
    expect(library.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(20);
    expect(library.courseList?.courses.filter((c) => c.code === "EL105")).toHaveLength(1);
  });

  it("checks History's distinct designated choices and each required elective level", () => {
    const p = program("liberal-arts-b42aa900c0fd");
    const choices = calculateGraduationProgress(plannedFromCatalog(p, ["HS240", "HS241", "HS242", "HS310", "HS311"]), p);
    expect(flatten(choices.courseGroups).find((g) => g.id === "arts-history-thai-history")?.completedCredits).toBe(6);
    expect(flatten(choices.courseGroups).find((g) => g.id === "arts-history-historiography")?.completedCredits).toBe(3);
    const low = calculateGraduationProgress(plannedFromCatalog(p, ["HS225", "HS226", "HS227"]), p);
    expect(low.requirements.find((r) => r.id === "arts-history-options-level-200")?.status).toBe("completed");
    expect(low.requirements.find((r) => r.id === "arts-history-options-level-300")?.status).toBe("missing");
    expect(low.requirements.find((r) => r.id === "arts-history-options-level-400")?.status).toBe("missing");
    expect(p.courseList?.courses.some((c) => c.code === "HS298")).toBe(true);
  });

  it("keeps Literature's designated400-level courses out of the separate elective minimum", () => {
    const p = program("liberal-arts-a4291acb15dc");
    const selected = ["LT411", "LT420", "LT421", "LT330", "LT331"];
    const progress = calculateGraduationProgress(plannedFromCatalog(p, selected), p);
    expect(progress.requirements.find((r) => r.id === "arts-english-literature-period-required")?.status).toBe("completed");
    expect(progress.requirements.find((r) => r.id === "arts-english-literature-theme-required")?.status).toBe("completed");
    expect(progress.requirements.find((r) => r.id === "arts-english-literature-practice-required")?.status).toBe("completed");
    expect(progress.requirements.find((r) => r.id === "arts-english-literature-options-level-400")?.status).toBe("missing");
  });

  it("restores German GE foundations and preserves French placement routes", () => {
    const french = program("liberal-arts-ec60440f1cca");
    expect(french.pathways).toHaveLength(2);
    const beginner = calculateGraduationProgress(plannedFromCatalog(french, ["EL105", "FR171", "FR172"]), french, null, null, "arts-french-beginner");
    expect(beginner.requirements.find((r) => r.id === "arts-french-ge-fixed")?.status).not.toBe("completed");
    const background = calculateGraduationProgress(plannedFromCatalog(french, ["EL105", "FR171", "FR172"]), french, null, null, "arts-french-background");
    expect(background.requirements.find((r) => r.id === "arts-french-ge-fixed")?.status).toBe("completed");
    const german = program("liberal-arts-f13020534c8d");
    expect(german.pathways).toHaveLength(3);
    expect(german.courseList?.courses.find((c) => c.code === "GR111")).toMatchObject({ nameTh: "ภาษาเยอรมัน 1", nameEn: "German 1", credits: 3 });
    const waived = calculateGraduationProgress(plannedFromCatalog(german, ["EL105", "GR111", "GR112"]), german, null, null, "arts-german-waive-both");
    expect(waived.requirements.find((r) => r.id === "arts-german-ge-fixed")?.status).toBe("completed");
    expect(flatten(waived.courseGroups).find((g) => g.id === "arts-german-ge")?.completedCredits).toBe(3);
  });

  it("places Japanese foundation credits in free electives and preserves Chinese fractional credits", () => {
    const japanese = program("liberal-arts-4c0d36eacc5d");
    const progress = calculateGraduationProgress(plannedFromCatalog(japanese, ["JP111", "JP112"]), japanese);
    expect(flatten(progress.courseGroups).find((g) => g.id === "arts-japanese-free")?.completedCredits).toBe(6);
    expect(flatten(progress.courseGroups).find((g) => g.id === "arts-japanese-fixed")?.completedCredits).toBe(0);
    expect(japanese.requirements.find((r) => r.id === "arts-japanese-major-required")?.courseCodes).toHaveLength(15);
    const chinese = program("liberal-arts-9604ae2ce2f5");
    for (const code of ["CH101", "CH102", "CH111", "CH112"]) {
      expect(chinese.courseList?.courses.find((c) => c.code === code)?.credits).toBe(1.5);
    }
    const fixed = chinese.requirements.find((r) => r.id === "arts-chinese-major-required")?.courseCodes ?? [];
    expect(calculateGraduationProgress(plannedFromCatalog(chinese, fixed), chinese).requirements.find((r) => r.id === "arts-chinese-major-required")?.completedCredits).toBe(36);
    expect(chinese.requirements.find((r) => r.id === "arts-chinese-designated-required")?.courseCodes).toEqual(["CH461", "CH491", "CH492"]);
  });

  it("enforces Spanish major exclusions and Linguistics' source-backed English choice", () => {
    const spanish = program("liberal-arts-43cc85713261");
    expect(spanish.courseList?.courses.some((c) => ["SP205", "SP206"].includes(c.code ?? ""))).toBe(false);
    const bad = calculateGraduationProgress(plannedFromCatalog(spanish, ["SP295", "SP296"]), spanish, null, null, null, {}, null,
      assignmentsFor(spanish.id, { SP295: "arts-spanish-options", SP296: "arts-spanish-options" }));
    expect(flatten(bad.courseGroups).find((g) => g.id === "arts-spanish-options")?.completedCredits).toBe(0);
    const allowed = calculateGraduationProgress(plannedFromCatalog(spanish, ["SP295", "SP296"]), spanish, null, null, null, {}, null,
      assignmentsFor(spanish.id, { SP295: "arts-spanish-free", SP296: "arts-spanish-free" }));
    expect(flatten(allowed.courseGroups).find((g) => g.id === "arts-spanish-free")?.completedCredits).toBe(6);
    const linguistic = program("liberal-arts-90540509ff0b");
    const english = calculateGraduationProgress([planned("EG231"), planned("EL241"), planned("EL242"), planned("EL341")], linguistic,
      null, null, null, {}, "arts-linguistics-english");
    expect(flatten(english.courseGroups).find((g) => g.id === "arts-linguistics-foreign")?.status).toBe("completed");
    const core = calculateGraduationProgress(plannedFromCatalog(linguistic, ["EG211", "EG214", "EG221"]), linguistic,
      null, null, null, {}, "arts-linguistics-english");
    expect(flatten(core.courseGroups).find((g) => g.id === "arts-linguistics-foreign")?.completedCredits).toBe(0);
  });

  it("keeps adjacent section headings and credit totals out of displayed course names", () => {
    for (const p of CURRICULUM_PROGRAMS) {
      for (const scope of [p, ...p.pathways]) {
        for (const c of scope.courseList?.courses ?? []) {
          expect(c.nameTh ?? "", `${p.id}/${c.code}`).not.toMatch(/หน่วยกิต|บังคับ(?:เรียน)?\s*\d+\s*วิชา|ต่อไปนี้|นักศึกษา(?:เลือก|จะ)|\d+(?:\.\d+){2,}/);
        }
      }
    }
    const bjm = program("journalism-b34216eb1645");
    expect(bjm.courseList?.courses.find((c) => c.code === "JM491")?.nameTh).toBe("การศึกษาเฉพาะเรื่อง");
    expect(bjm.courseList?.courses.find((c) => c.code === "JM466")?.nameTh).toBe("กลยุทธ์ดิจิทัล");
    expect(bjm.courseList?.courses.find((c) => c.code === "CIS107")?.nameTh).toBe("นวัตกรรมข้อมูลและผู้ประกอบการ");
    expect(bjm.courseList?.courses.find((c) => c.code === "JM477")?.nameTh).toBe("การถ่ายภาพในสตูดิโอ");
    const pharmacy = program("pharmacy-0e098645e572");
    expect(pharmacy.courseList?.courses.find((c) => c.code === "PMS538")?.nameTh).toBe("เภสัชกรรมแผนไทย");
    expect(pharmacy.courseList?.courses.find((c) => c.code === "PMC613")?.nameTh).toBe("การฝึกปฏิบัติงานระบบยาเพื่อความปลอดภัยของผู้ป่วย");
    const cardio = program("cicm-8fc1000ee7a2");
    expect(cardio.courseList?.courses.find((c) => c.code === "CMM125")?.nameTh).toBe("ชีวสถิติและการระบาดวิทยาสำหรับวิทยาศาสตร์การแพทย์");
  });

  it("counts one course from each printed Thai BBA elective alternative", () => {
    const p = program("business-06b35a75eea2");
    const om = "bba-thai-operations";
    for (const pair of [["OM421", "IS461"], ["OM422", "IS312"], ["OM424", "AC317"]]) {
      const progress = calculateGraduationProgress(plannedFromCatalog(p, pair), p, null, null, om);
      const elective = flatten(progress.courseGroups).find((g) => g.id === `${om}-electives`);
      expect(elective?.completedCredits, pair.join("/")).toBe(3);
      expect(elective?.status).not.toBe("completed");
    }
    const ib = "bba-thai-international-business";
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["IS319", "MK319", "LO442", "OM413"]), p, null, null, ib);
    expect(flatten(result.courseGroups).find((g) => g.id === `${ib}-electives-b`)?.completedCredits).toBe(6);
    expect(flatten(result.courseGroups).find((g) => g.id === `${ib}-electives-b`)?.status).not.toBe("completed");
  });

  it("keeps page footers out of the Thai BBA course titles at split-page rows", () => {
    const p = program("business-06b35a75eea2");
    for (const code of ["EC213", "OM313", "MK322", "OM316", "IS282", "ER312", "IS315", "MK317", "HR315", "MK326", "IT372", "RB316", "RB431"]) {
      const matches = p.courseList?.courses.filter((c) => c.code === code) ?? [];
      expect(matches.length, code).toBeGreaterThan(0);
      expect(matches.every((c) => !/\s{2,}\d{1,3}$/.test(c.nameTh ?? "")), code).toBe(true);
    }
    expect(p.courseList?.courses.find((c) => c.code === "EC213")?.nameTh).toBe("เศรษฐศาสตร์จุลภาคเบื้องต้น");
    expect(p.courseList?.courses.find((c) => c.code === "BA341")?.nameEn).toBe("Special Topics in Business Administration 3");
  });

  it("uses the approved Media Studies2566 curriculum and five exact GE pools", () => {
    const p = program("journalism-b34216eb1645");
    expect(p.curriculumYear).toBe("2566");
    expect(p.totalCredits).toBe(129);
    expect(p.courseList?.courses).toHaveLength(120);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(24);
    expect(p.courseList?.courses.find((c) => c.code === "EL105")?.category).toBe("choice");
    expect(p.courseList?.courses.some((c) => c.code === "TU050")).toBe(false);
    const ge = ["TU101", "TU109", "TU121", "EL105", "FR171", "FR172", "TU103", "TU108", "TU201", "TU300"];
    const progress = calculateGraduationProgress(plannedFromCatalog(p, ge), p);
    expect(flatten(progress.courseGroups).find((g) => g.id === "bjm-ge")?.status).toBe("completed");
    expect(progress.completedCredits).toBe(30);
    expect(p.sourceNoteEn).toContain("at least C");
  });

  it("allows Media Studies' six designated electives to span the website's two columns", () => {
    const p = program("journalism-b34216eb1645");
    const mixed = ["JM311", "JM318", "JM413", "JM356", "JM456", "JM466"];
    const progress = calculateGraduationProgress(plannedFromCatalog(p, mixed), p);
    expect(flatten(progress.courseGroups).find((g) => g.id === "bjm-electives")?.status).toBe("completed");
    expect(progress.completedCredits).toBe(18);
    const practice = calculateGraduationProgress(plannedFromCatalog(p, ["JM490", "JM491"]), p);
    expect(flatten(practice.courseGroups).find((g) => g.id === "bjm-practice")?.completedCredits).toBe(3);
    expect(practice.completedCredits).toBe(3);
  });

  it("enforces Media Studies' GE100 free-elective exclusion while accepting approved higher language options", () => {
    const p = program("journalism-b34216eb1645");
    const low = calculateGraduationProgress(plannedFromCatalog(p, ["CH171"]), p, null, null, null, {}, null,
      assignmentsFor(p.id, { CH171: "bjm-free" }));
    expect(flatten(low.courseGroups).find((g) => g.id === "bjm-free")?.completedCredits).toBe(0);
    const high = calculateGraduationProgress(plannedFromCatalog(p, ["AS275", "JM401"]), p, null, null, null, {}, null,
      assignmentsFor(p.id, { AS275: "bjm-free" }));
    expect(flatten(high.courseGroups).find((g) => g.id === "bjm-free")?.completedCredits).toBe(6);
  });

  it("uses Creative Industrial Crafts2569's complete bachelor structure and separate design choices", () => {
    const p = program("fine-arts-c7ab0c559880");
    expect(p.curriculumYear).toBe("2569");
    expect(p.totalCredits).toBe(123);
    expect(p.courseList?.courses).toHaveLength(64);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(26);
    expect(p.pathways).toHaveLength(6);
    for (const path of p.pathways) {
      expect(path.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(30);
      expect(path.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(123);
    }
    for (const [code, credits] of [["CID350", 2], ["CID360", 1], ["CID461", 6], ["FA203", 2]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(credits);
    }
    expect(p.sourceNoteEn).toContain("stale110-credit diploma");
  });

  it("does not make every Creative Industrial Crafts emphasis or free elective compulsory", () => {
    const p = program("fine-arts-c7ab0c559880");
    expect(p.courseList?.courses.find((c) => c.code === "CID316")?.category).toBe("elective");
    const path = p.pathways.find((r) => r.id === "craft-culture-furniture")!;
    expect(path.courseList?.courses.some((c) => c.code === "CID273")).toBe(false);
    expect(path.courseList?.courses.some((c) => c.code === "CID286")).toBe(false);
    const choices = ["CID270", "CID271", "CID371", "CID375", "CID471", "CID285", "CID288", "CID495", "CID316", "CID317"];
    const progress = calculateGraduationProgress(plannedFromCatalog(p, choices), p, null, null, path.id);
    for (const id of ["craft-branch", "craft-field", "craft-free"]) {
      expect(flatten(progress.courseGroups).find((g) => g.id === id)?.status).toBe("completed");
    }
    expect(progress.completedCredits).toBe(30);
    expect(progress.requirements.find((r) => r.id === "craft-ge-english-required")?.status).toBe("missing");
  });

  it("uses each TEP/TEPE major's own TU compulsory list and current total", () => {
    const p = program("engineering-e2e29bf7a3ce");
    expect(p.pathways).toHaveLength(20);
    for (const [id, total, fixed] of [
      ["tep-chemical", 144, 35], ["tep-civil", 143, 36], ["tep-electrical", 146, 34], ["tep-mechanical", 148, 35],
      ["tepe-chemical-management", 150, 55], ["tepe-civil-real-estate", 151, 56],
      ["tepe-electrical-data", 150, 52], ["tepe-mechanical-industrial-management", 150, 54],
    ] as const) {
      const route = p.pathways.find((r) => r.id === id)!;
      expect(route.totalCredits, id).toBe(total);
      expect(route.courseList?.courses.filter((c) => c.category === "required"), id).toHaveLength(fixed);
      expect(route.courseList?.courses.some((c) => c.code === "BUSI2015"), id).toBe(false);
      const result = calculateGraduationProgress([], p, null, null, id);
      expect(result.courseGroups.reduce((n, g) => n + (g.requiredCredits ?? 0), 0), id).toBe(total);
    }
    expect(program("engineering-ca19417900f5").pathways).toHaveLength(4);
    expect(program("engineering-7d9cfbfd4d07").pathways).toHaveLength(20);
  });

  it("counts TEPE long internships as nine credits and short training as one", () => {
    const p = program("engineering-e2e29bf7a3ce");
    for (const [id, long, short] of [
      ["tepe-chemical-management", "TSE423", "CHE382"], ["tepe-civil-real-estate", "TSE422", "TSE390"],
      ["tepe-electrical-data", "TSE421", "TSE300"], ["tepe-mechanical-industrial-management", "TSE424", "TSE380"],
    ] as const) {
      const path = p.pathways.find((r) => r.id === id + "-internship")!;
      expect(path.courseList?.courses.find((c) => c.code === long)?.credits).toBe(9);
      expect(path.courseList?.courses.find((c) => c.code === short)?.credits).toBe(1);
      const result = calculateGraduationProgress([planned(long, 9), planned(short, 1)], p, null, null, path.id);
      expect(flatten(result.courseGroups).find((g) => g.id === id + "-route")?.status).toBe("completed");
      expect(result.completedCredits).toBe(10);
      expect(path.sourceNoteEn).toContain("480");
    }
  });

  it("requires the complete selected TEPE research or exchange track", () => {
    const p = program("engineering-e2e29bf7a3ce");
    const id = "tepe-civil-real-estate";
    const incomplete = calculateGraduationProgress([planned("TSE403", 1), planned("CE437"), planned("TSE411")], p, null, null, id);
    expect(flatten(incomplete.courseGroups).find((g) => g.id === id + "-route")?.status).toBe("missing");
    expect(incomplete.requirements.find((r) => r.id === id + "-project-required")?.missingCourseCodes).toEqual(["TSE404"]);
    const research = calculateGraduationProgress([planned("TSE403", 1), planned("TSE404", 2), planned("CE437"), planned("CE544")], p, null, null, id);
    expect(flatten(research.courseGroups).find((g) => g.id === id + "-route")?.completedCredits).toBe(9);
    expect(flatten(research.courseGroups).find((g) => g.id === id + "-route")?.status).toBe("completed");
    const exchange = calculateGraduationProgress(["TSE411", "TSE412", "TSE413"].map((c) => planned(c)), p, null, null, id + "-exchange");
    expect(flatten(exchange.courseGroups).find((g) => g.id === id + "-route")?.status).toBe("completed");
  });

  it("keeps the TEPE zero-credit ethics and seminar courses compulsory", () => {
    const p = program("engineering-e2e29bf7a3ce");
    const id = "tepe-mechanical-industrial-management";
    const path = p.pathways.find((r) => r.id === id)!;
    expect(path.courseList?.courses.find((c) => c.code === "TSE480")).toMatchObject({ credits: 0, category: "required" });
    expect(path.courseList?.courses.find((c) => c.code === "TSE407")).toMatchObject({ credits: 1, category: "required" });
    const missing = calculateGraduationProgress([], p, null, null, id);
    expect(missing.requirements.find((r) => r.id === id + "-engineering-required")?.missingCourseCodes).toContain("TSE100");
    expect(missing.requirements.find((r) => r.id === id + "-major-required")?.missingCourseCodes).toContain("TSE480");
    const result = calculateGraduationProgress([planned("TSE100", 0), planned("TSE480", 0)], p, null, null, id);
    expect(result.completedCredits).toBe(0);
    expect(result.requirements.find((r) => r.id === id + "-major-required")?.missingCourseCodes).not.toContain("TSE480");
    expect(result.requirements.find((r) => r.id === id + "-engineering-required")?.missingCourseCodes).not.toContain("TSE100");
  });

  it("gives TEPE 3+1 its own reduced TU list and manually approved partner credits", () => {
    const p = program("engineering-e2e29bf7a3ce");
    for (const [id, tuMajor, partnerMajor] of [
      ["tepe-chemical-management", 70, 20], ["tepe-civil-real-estate", 73, 18],
      ["tepe-electrical-data", 72, 18], ["tepe-mechanical-industrial-management", 76, 14],
    ] as const) {
      const path = p.pathways.find((r) => r.id === id + "-partner")!;
      expect(path.requirementGroups?.find((g) => g.id === id + "-major")?.requiredCredits).toBe(tuMajor);
      expect(path.requirementGroups?.find((g) => g.id === id + "-partner-major")?.requiredCredits).toBe(partnerMajor);
      expect(path.courseList?.courses.some((c) => ["AP168", "DE101", "TSE480"].includes(c.code ?? ""))).toBe(false);
      const result = calculateGraduationProgress([planned("OTHER400", partnerMajor)], p, null, null, path.id);
      expect(flatten(result.courseGroups).find((g) => g.id === id + "-partner-major")?.completedCredits).toBe(0);
      expect(result.courseGroups.reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(path.totalCredits);
    }
  });

  it("retains conflicting TEPE Electrical research codes without inventing titles", () => {
    const p = program("engineering-e2e29bf7a3ce");
    const id = "tepe-electrical-data";
    const path = p.pathways.find((r) => r.id === id)!;
    for (const code of ["LE411", "LE412", "LE413"]) {
      expect(path.courseList?.courses.find((c) => c.code === code)).toMatchObject({ credits: 3, nameEn: null });
    }
    expect(path.sourceNoteEn).toContain("LE408/409");
    const conflict = calculateGraduationProgress([planned("LE408"), planned("LE409")], p, null, null, id);
    expect(flatten(conflict.courseGroups).find((g) => g.id === id + "-options")?.completedCredits).toBe(0);
    const form = calculateGraduationProgress([planned("LE411"), planned("LE413")], p, null, null, id);
    expect(flatten(form.courseGroups).find((g) => g.id === id + "-options")?.status).toBe("completed");
  });

  it("gives each SIIT major its own structure, fixed list and study tracks", () => {
    const checks = [
      ["siit-daa2a7f53b9b", 139, 103, 33, 4], ["siit-f47cd9c7b969", 141, 70, 44, 3],
      ["siit-72f2e95c2b13", 136, 63, 44, 4], ["siit-4048d5c8b6a8", 136, 68, 40, 3],
      ["siit-b23359fd2c61", 136, 83, 40, 3], ["siit-acc4777501c3", 138, 91, 39, 3],
      ["siit-93010d92a93f", 138, 77, 44, 4], ["siit-79036303924f", 139, 77, 47, 3],
    ] as const;
    for (const [id, total, rows, fixed, tracks] of checks) {
      const p = program(id);
      expect(p.totalCredits).toBe(total);
      expect(p.curriculumYear).toBe("2566");
      expect(p.courseList?.courses, id).toHaveLength(rows);
      expect(p.courseList?.courses.filter((c) => c.category === "required"), id).toHaveLength(fixed);
      expect(p.pathways, id).toHaveLength(tracks);
      for (const path of p.pathways) {
        const result = calculateGraduationProgress([], p, null, null, path.id);
        expect(result.courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0), path.id).toBe(total);
        expect(path.courseList?.courses.every((c) => c.credits !== null)).toBe(true);
      }
    }
  });

  it("requires SIIT's nine specified GE courses and one well-being alternative", () => {
    const p = program("siit-4048d5c8b6a8");
    const fixed = ["GTS231", "TU109", "EL105", "TU106", "GTS123", "GTS124", "GTS131", "GTS101", "TU100"];
    const all = calculateGraduationProgress(plannedFromCatalog(p, [...fixed, "TU108", "TU201"]), p);
    expect(flatten(all.courseGroups).find((g) => g.id === "siit-cpe-ge")?.status).toBe("completed");
    expect(all.completedCredits).toBe(30);
    const missing = calculateGraduationProgress(plannedFromCatalog(p, fixed.filter((c) => c !== "EL105")), p);
    expect(missing.requirements.find((r) => r.id === "siit-cpe-ge-fixed-required")?.status).toBe("missing");
    expect(p.courseList?.courses.find((c) => c.code === "GTS231")?.nameEn).toBe("Law and Technology");
    expect(p.courseList?.courses.find((c) => c.code === "TU100")?.nameEn).toBe("Civic Engagement");
  });

  it.each([
    ["siit-acc4777501c3", "siit-ee", "EES306", "branch"],
    ["siit-daa2a7f53b9b", "siit-ba", "BAS494", "options"],
  ])("keeps description-only %s offerings outside current named major pools", (id, prefix, code, block) => {
    const p = program(id);
    expect(p.courseList?.courses.some((c) => c.code === code)).toBe(false);
    expect(p.requirementGroups?.find((g) => g.id === `${prefix}-${block}`)?.courseCodes).not.toContain(code);
    const automatic = calculateGraduationProgress([planned(code)], p);
    expect(flatten(automatic.courseGroups).find((g) => g.id === `${prefix}-${block}`)?.completedCredits).toBe(0);
    // The source does not prohibit approved free credit; content equivalence remains a manual check.
    const manual = calculateGraduationProgress([planned(code)], p, null, null, null, {}, null,
      assignmentsFor(id, { [code]: `${prefix}-free` }));
    expect(flatten(manual.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(3);
    expect(p.sourceNoteEn).toContain("must not duplicate contents");
  });

  it.each([
    ["siit-daa2a7f53b9b", "siit-ba", "BAS410", 3],
    ["siit-f47cd9c7b969", "siit-ce", "GTS451", 6],
    ["siit-4048d5c8b6a8", "siit-cpe", "CSS496", 3],
    ["siit-b23359fd2c61", "siit-de", "DES412", 3],
    ["siit-acc4777501c3", "siit-ee", "EES491", 1],
    ["siit-93010d92a93f", "siit-ie", "GTS452", 6],
    ["siit-79036303924f", "siit-me", "MES407", 2],
  ] as const)("restores approved named free offering %s/%s/%s", (id, prefix, code, credits) => {
    const p = program(id);
    const row = p.courseList?.courses.find((c) => c.code === code);
    expect(row?.credits).toBe(credits);
    expect(row?.nameTh).toBeTruthy();
    expect(row?.category).toBe("choice");
    const result = calculateGraduationProgress(plannedFromCatalog(p, [code]), p);
    expect(flatten(result.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(credits);
    expect(result.courseProgress[0].primaryGroupId).toBe(`${prefix}-free`);
  });

  it.each([
    ["siit-daa2a7f53b9b", "siit-ba"], ["siit-f47cd9c7b969", "siit-ce"],
    ["siit-72f2e95c2b13", "siit-che"], ["siit-4048d5c8b6a8", "siit-cpe"],
    ["siit-b23359fd2c61", "siit-de"], ["siit-acc4777501c3", "siit-ee"],
    ["siit-93010d92a93f", "siit-ie"], ["siit-79036303924f", "siit-me"],
  ])("enforces approved GE100 free exclusions for %s", (id, prefix) => {
    const p = program(id);
    const codes = ["TU100", "TU109", "EL105", "GTS101", "GTS123", "GTS124", "GTS131", "LAS101"];
    const result = calculateGraduationProgress(codes.map((code) => planned(code)), p, null, null, null, {}, null,
      assignmentsFor(id, Object.fromEntries(codes.map((code) => [code, `${prefix}-free`]))));
    expect(flatten(result.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(0);
    expect(result.courseProgress.every((c) => c.primaryGroupId !== `${prefix}-free`)).toBe(true);
    // A100-level course is not barred solely by its number: content overlap is checked separately.
    const outside = calculateGraduationProgress([planned("SCS141")], p, null, null, null, {}, null,
      assignmentsFor(id, { SCS141: `${prefix}-free` }));
    expect(flatten(outside.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(3);
  });

  it.each([
    ["siit-daa2a7f53b9b", "siit-ba"], ["siit-f47cd9c7b969", "siit-ce"],
    ["siit-72f2e95c2b13", "siit-che"], ["siit-4048d5c8b6a8", "siit-cpe"],
    ["siit-b23359fd2c61", "siit-de"], ["siit-acc4777501c3", "siit-ee"],
    ["siit-93010d92a93f", "siit-ie"], ["siit-79036303924f", "siit-me"],
  ])("keeps SIIT preparation outside degree totals for %s", (id, prefix) => {
    const p = program(id);
    const result = calculateGraduationProgress([planned("SCS140", 3), planned("GTS401", 6)], p,
      null, null, null, {}, null, assignmentsFor(id, { SCS140: `${prefix}-free`, GTS401: `${prefix}-free` }));
    expect(result.completedCredits).toBe(0);
    expect(flatten(result.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(0);
    expect(p.nonCreditCourseCodes).toEqual(["SCS140", "GTS401"]);
  });

  it.each([
    ["siit-79036303924f", "siit-me", "MES302", 2],
    ["siit-93010d92a93f", "siit-ie", "IES397", 3],
  ] as const)("keeps a course restricted to other majors outside own free credit for %s", (id, prefix, code, credits) => {
    const p = program(id);
    const own = calculateGraduationProgress([planned(code, credits)], p, null, null, null, {}, null,
      assignmentsFor(id, { [code]: `${prefix}-free` }));
    expect(own.completedCredits).toBe(0);
    const outside = program("siit-f47cd9c7b969");
    const allowed = calculateGraduationProgress([planned(code, credits)], outside, null, null, null, {}, null,
      assignmentsFor(outside.id, { [code]: "siit-ce-free" }));
    expect(flatten(allowed.courseGroups).find((g) => g.id === "siit-ce-free")?.completedCredits).toBe(credits);
  });

  it("retains approved free exclusions when a combined SIIT entry selects its Mechanical route", () => {
    const p = program("siit-0e08648eed5a");
    const pathId = "siit-general-mechanical";
    const courses = [planned("MES302", 2), planned("SCS140"), planned("GTS401", 6)];
    const assignments = Object.fromEntries(courses.map((c) =>
      [courseGroupAssignmentKey(p.id, pathId, null, c.code), "siit-me-free"]));
    const result = calculateGraduationProgress(courses, p, null, null, pathId, {}, null, assignments);
    expect(result.completedCredits).toBe(0);
    expect(flatten(result.courseGroups).find((g) => g.id === "siit-me-free")?.completedCredits).toBe(0);
  });

  it("keeps SIIT Business options independent of its special-study track", () => {
    const p = program("siit-daa2a7f53b9b");
    expect(p.courseList?.courses.find((c) => c.code === "BAS372")).toMatchObject({ credits: 3, nameEn: "Financial Technologies" });
    expect(p.courseList?.courses.find((c) => c.code === "BAS241")?.nameEn).toBe("Applied Business Analytics and Optimization for Decision Making");
    const options = ["BAS360", "BAS361", "BAS362", "BAS363", "BAS364", "BAS350", "BAS351", "BAS372"];
    const result = calculateGraduationProgress(plannedFromCatalog(p, [...options, "BAS300", "BAS403", "BAS404"]), p, null, null,
      "siit-ba-startup", {}, "siit-ba-business-analytics");
    expect(flatten(result.courseGroups).find((g) => g.id === "siit-ba-options")?.status).toBe("completed");
    expect(flatten(result.courseGroups).find((g) => g.id === "siit-ba-route")?.status).toBe("completed");
    expect(result.completedCredits).toBe(31);
    const missing = calculateGraduationProgress(plannedFromCatalog(p, options.filter((c) => c !== "BAS364")), p, null, null,
      "siit-ba-startup", {}, "siit-ba-business-analytics");
    expect(missing.requirements.find((r) => r.id === "siit-ba-business-analytics-required")?.status).toBe("missing");
    expect(p.requirementGroups?.find((g) => g.id === "siit-ba-options")?.courseCodes).not.toContain("BAS356");
  });

  it("requires SIIT Civil's selected track separately from its technical electives", () => {
    const p = program("siit-f47cd9c7b969");
    const technical = p.requirementGroups!.find((g) => g.id === "siit-ce-technical")!.courseCodes!.slice(0, 2);
    const incomplete = calculateGraduationProgress(plannedFromCatalog(p, technical), p, null, null, "siit-ce-senior");
    expect(incomplete.requirements.find((r) => r.id === "siit-ce-route-required")?.status).toBe("missing");
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["CES303", "CES403", "CES409", "CES410"]), p, null, null, "siit-ce-exchange");
    expect(flatten(result.courseGroups).find((g) => g.id === "siit-ce-route")?.status).toBe("completed");
    expect(result.completedCredits).toBe(6);
  });

  it("does not count both SIIT Chemical exchange alternatives in one slot", () => {
    const p = program("siit-72f2e95c2b13");
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["CHS301", "CHS302", "CHS486", "CHS487", "CHS488"]), p, null, null, "siit-che-exchange");
    expect(flatten(result.courseGroups).find((g) => g.id === "siit-che-route")?.status).toBe("completed");
    expect(result.completedCredits).toBe(6);
    expect(result.courseProgress.find((c) => c.code === "CHS487")?.primaryGroupId).toBeNull();
  });

  it("supports SIIT's general Computer/Digital options and restores long elective titles", () => {
    const cpe = program("siit-4048d5c8b6a8");
    const mixed = ["CSS431", "CSS451", "CSS481", "CSS486"];
    const general = calculateGraduationProgress(plannedFromCatalog(cpe, mixed), cpe, null, null, "siit-cpe-extended", {}, "siit-cpe-general");
    expect(flatten(general.courseGroups).find((g) => g.id === "siit-cpe-options")?.status).toBe("completed");
    const ai = calculateGraduationProgress(plannedFromCatalog(cpe, mixed), cpe, null, null, "siit-cpe-extended", {}, "siit-cpe-ai");
    expect(ai.requirements.find((r) => r.id === "siit-cpe-ai-required")?.status).toBe("missing");
    const de = program("siit-b23359fd2c61");
    expect(de.courseList?.courses.find((c) => c.code === "DES435")?.nameEn).toBe("Virtual Reality and Augmented Reality for Data Analytics");
    const data = calculateGraduationProgress(plannedFromCatalog(de, ["DES431", "DES432", "DES433", "DES435"]), de, null, null, "siit-de-senior", {}, "siit-de-data-science");
    expect(flatten(data.courseGroups).find((g) => g.id === "siit-de-options")?.status).toBe("completed");
  });

  it("requires one complete SIIT Electrical branch", () => {
    const p = program("siit-acc4777501c3");
    const branches = p.requirementGroups!.find((g) => g.id === "siit-ee-branch")!.exclusiveCourseGroups!;
    const common = branches[0].courseCodes.filter((c) => branches[1].courseCodes.includes(c));
    const first = branches[0].courseCodes.filter((c) => !common.includes(c));
    const second = branches[1].courseCodes.filter((c) => !common.includes(c));
    const mixed = calculateGraduationProgress(plannedFromCatalog(p, [...common, ...first.slice(0, 4), ...second.slice(0, 4)]), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "siit-ee-branch")?.status).toBe("missing");
    const complete = calculateGraduationProgress(plannedFromCatalog(p, branches[1].courseCodes), p, null, null, "siit-ee-extended", {}, "siit-ee-power");
    expect(flatten(complete.courseGroups).find((g) => g.id === "siit-ee-branch")?.status).toBe("completed");
    expect(complete.completedCredits).toBe(69);
  });

  it("uses SIIT Industrial's track-specific technical totals and variable-credit electives", () => {
    const p = program("siit-93010d92a93f");
    const extended = calculateGraduationProgress(plannedFromCatalog(p, ["IES404"]), p, null, null, "siit-ie-extended");
    expect(flatten(extended.courseGroups).find((g) => g.id === "siit-ie-route")?.status).toBe("completed");
    expect(flatten(extended.courseGroups).some((g) => g.id === "siit-ie-technical")).toBe(false);
    expect(extended.completedCredits).toBe(12);
    expect(p.courseList?.courses.find((c) => c.code === "IES363")).toMatchObject({ credits: 2, category: "elective" });
    const startup = calculateGraduationProgress(plannedFromCatalog(p, ["IES406", "IES363"]), p, null, null, "siit-ie-startup");
    expect(flatten(startup.courseGroups).find((g) => g.id === "siit-ie-route")?.requiredCredits).toBe(9);
    expect(flatten(startup.courseGroups).find((g) => g.id === "siit-ie-technical")?.requiredCredits).toBe(3);
    expect(flatten(startup.courseGroups).find((g) => g.id === "siit-ie-technical")?.status).toBe("missing");
  });

  it("preserves SIIT's combined-entry pathway ids with separate major/track rules", () => {
    const p = program("siit-0e08648eed5a");
    expect(p.totalCredits).toBeNull();
    expect(p.pathways).toHaveLength(17);
    for (const [id, total] of [["siit-general-civil", 141], ["siit-general-electrical", 138], ["siit-general-chemical", 136],
      ["siit-general-mechanical", 139], ["siit-general-industrial-logistics", 138]] as const) {
      expect(p.pathways.find((path) => path.id === id)?.totalCredits).toBe(total);
      expect(calculateGraduationProgress([], p, null, null, id).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(total);
    }
    const cd = program("siit-ad5435d6e9c3");
    expect(cd.pathways).toHaveLength(6);
    expect(cd.pathways.find((path) => path.id === "siit-computer-engineering")?.focusOptions).toHaveLength(3);
    expect(cd.pathways.find((path) => path.id === "siit-digital-engineering")?.focusOptions).toHaveLength(3);
  });

  it("uses Electronics Physics'122-credit structure and all38 fixed courses", () => {
    const p = program("science-f3b3b36be654");
    expect(p.totalCredits).toBe(122);
    expect(p.courseList?.courses).toHaveLength(58);
    const fixed = p.courseList!.courses.filter((c) => c.category === "required");
    expect(fixed).toHaveLength(38);
    expect(fixed.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(98);
    expect(p.courseList?.courses.find((c) => c.code === "NP392")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "LAS101")?.nameEn).toBe("Critical Thinking, Reading, and Writing");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(122);
    const oneHeading = calculateGraduationProgress(["NP206", "NP207", "NP306", "NP419"].map((c) => planned(c)), p);
    expect(oneHeading.requirements.find((r) => r.id === "elec-choices-required")?.status).toBe("completed");
    expect(flatten(oneHeading.courseGroups).find((g) => g.id === "elec-choices")?.status).toBe("completed");
  });

  it("lets unused Electronics compulsory choices satisfy electives once", () => {
    const p = program("science-f3b3b36be654");
    const codes = ["NP206", "NP207", "NP306", "NP419", "NP216", "NP217"];
    const assignments = assignmentsFor(p.id, { NP216: "elec-options", NP217: "elec-options" });
    const result = calculateGraduationProgress(codes.map((c) => planned(c)), p, null, null, null, {}, null, assignments);
    expect(flatten(result.courseGroups).find((g) => g.id === "elec-choices")?.completedCredits).toBe(12);
    expect(flatten(result.courseGroups).find((g) => g.id === "elec-options")?.completedCredits).toBe(6);
    expect(result.completedCredits).toBe(18);
    const invalid = calculateGraduationProgress([planned("SC131")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { SC131: "elec-options" }));
    expect(flatten(invalid.courseGroups).find((g) => g.id === "elec-options")?.completedCredits).toBe(0);
  });

  it("restores Bioenergy's TU109 alternative and three123-credit study paths", () => {
    const p = program("science-f08969419d19");
    expect(p.totalCredits).toBe(123);
    expect(p.courseList?.courses).toHaveLength(60);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(33);
    expect(p.courseList?.courses.find((c) => c.code === "TU109")).toMatchObject({ credits: 3, category: "choice", page: 14,
      sourceDocument: "Science-and-Technology/BSc-Bioenergy-2566-Full-Curriculum.pdf" });
    expect(p.courseList?.courses.find((c) => c.code === "BEB487")?.nameEn).toBe("Special Project in Bioenergy and Biochemical Refinery Technology 2");
    expect(p.pathways).toHaveLength(3);
    for (const path of p.pathways) {
      const fixed = path.courseList!.courses.filter((c) => c.category === "required");
      expect(fixed).toHaveLength(36);
      expect(fixed.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(path.id === "beb-cooperative" ? 102 : 96);
      expect(calculateGraduationProgress([], p, null, null, path.id).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(123);
    }
    const world = calculateGraduationProgress([planned("TU101"), planned("TU109")], p);
    expect(flatten(world.courseGroups).find((g) => g.id === "beb-ge-world")?.completedCredits).toBe(3);
    expect(world.completedCredits).toBe(3);
  });

  it("accepts any two Bioenergy research-group1 courses and requires a complete project pair", () => {
    const p = program("science-f08969419d19");
    const complete = calculateGraduationProgress([planned("BEB386", 1), ...["BEB426", "BEB427", "BEB486", "BEB487"].map((c) => planned(c))], p, null, null, "beb-research-project");
    expect(flatten(complete.courseGroups).find((g) => g.id === "beb-route")?.status).toBe("completed");
    expect(complete.completedCredits).toBe(13);
    const mixed = calculateGraduationProgress([planned("BEB386", 1), ...["BEB426", "BEB427", "BEB486", "BEB489"].map((c) => planned(c))], p, null, null, "beb-research-project");
    expect(mixed.requirements.find((r) => r.id === "beb-route-fixed-required")?.status).toBe("missing");
    expect(mixed.completedCredits).toBe(10);
    const excess = calculateGraduationProgress(["BEB406", "BEB407", "BEB426", "BEB427"].map((c) => planned(c)), p, null, null, "beb-research-project");
    expect(flatten(excess.courseGroups).find((g) => g.id === "beb-research-options")?.completedCredits).toBe(6);
    expect(excess.completedCredits).toBe(6);
  });

  it("requires both Bioenergy cooperative placements and excludes GE100 from free credits", () => {
    const p = program("science-f08969419d19");
    const missing = calculateGraduationProgress([planned("BEB396", 1), planned("BEB496", 6)], p, null, null, "beb-cooperative");
    expect(missing.requirements.find((r) => r.id === "beb-route-fixed-required")?.status).toBe("missing");
    const complete = calculateGraduationProgress([planned("BEB396", 1), planned("BEB496", 6), planned("BEB497", 6)], p, null, null, "beb-cooperative");
    expect(flatten(complete.courseGroups).find((g) => g.id === "beb-route")?.status).toBe("completed");
    const invalid = calculateGraduationProgress([planned("TU109")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { TU109: "beb-free" }));
    expect(flatten(invalid.courseGroups).find((g) => g.id === "beb-free")?.completedCredits).toBe(0);
  });

  it("uses Agriculture's own138-course source and six136-credit study paths", () => {
    const p = program("science-cfd6590e0668");
    expect(p.sourceDocument).toBe("Science-and-Technology/BSc-Agricultural-Technology-2566-Full-Curriculum.pdf");
    expect(p.courseList?.courses).toHaveLength(138);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(29);
    expect(p.courseList?.courses.find((c) => c.code === "AT449")).toMatchObject({ credits: 3, category: "elective", page: 24 });
    expect(p.pathways).toHaveLength(6);
    for (const pathway of p.pathways) {
      const project = pathway.id.endsWith("project");
      expect(pathway.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(project ? 38 : 37);
      expect(pathway.courseList?.courses.some((c) => c.code === "AT493")).toBe(!project);
      expect(pathway.courseList?.courses.some((c) => c.code === "AT492")).toBe(project);
      expect(pathway.courseList?.courses.some((c) => c.code === "AT391")).toBe(project);
      expect(calculateGraduationProgress([], p, null, null, pathway.id).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(136);
    }
    expect(p.pathways.find((x) => x.id === "agri-plant-project")?.courseList?.courses.find((c) => c.code === "AT311")?.category).toBe("required");
    expect(p.pathways.find((x) => x.id === "agri-plant-project")?.courseList?.courses.some((c) => c.code === "AT331")).toBe(false);
  });

  it("requires Agriculture's selected-major electives and a single experimental-design option", () => {
    const p = program("science-cfd6590e0668");
    const shared = ["AT306", "AT307", "AT308", "AT309", "AT376", "AT408", "AT409"].map((c) => planned(c));
    const incomplete = calculateGraduationProgress(shared, p, null, null, "agri-plant-project");
    expect(incomplete.requirements.find((r) => r.id === "agri-major-options-own-required")?.status).toBe("missing");
    const complete = calculateGraduationProgress(["AT316", "AT317", "AT318", "AT326", "AT327", "AT306", "AT307", "ST338", "ST431"].map((c) => planned(c)), p, null, null, "agri-plant-project");
    expect(complete.requirements.find((r) => r.id === "agri-major-options-own-required")?.status).toBe("completed");
    expect(flatten(complete.courseGroups).find((g) => g.id === "agri-major-options")?.status).toBe("completed");
    expect(flatten(complete.courseGroups).find((g) => g.id === "agri-statistics")?.completedCredits).toBe(3);
  });

  it("uses Agriculture's four field courses for project and three plus six-credit cooperative placement", () => {
    const p = program("science-cfd6590e0668");
    const project = calculateGraduationProgress(["AT191", "AT291", "AT292", "AT391"].map((c) => planned(c, 1)), p, null, null, "agri-plant-project");
    expect(flatten(project.courseGroups).find((g) => g.id === "agri-practice")).toMatchObject({ completedCredits: 4, status: "completed" });
    const cooperative = calculateGraduationProgress([...(["AT191", "AT291", "AT292"].map((c) => planned(c, 1))), planned("AT493", 6), planned("AT391", 1)], p, null, null, "agri-plant-cooperative");
    expect(flatten(cooperative.courseGroups).find((g) => g.id === "agri-practice")).toMatchObject({ completedCredits: 9, status: "completed" });
    expect(cooperative.completedCredits).toBe(9);
  });

  it("uses DTI's90 own degree rows and complete future-skills alternatives", () => {
    const p = program("science-dfc1b727dc12");
    expect(p.totalCredits).toBe(120);
    expect(p.courseList?.courses).toHaveLength(90);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(20);
    expect(p.courseList?.courses.some((c) => ["MA207", "MA218", "PB287", "PB317", "SC217", "SI232"].includes(c.code ?? ""))).toBe(false);
    expect(p.requirementGroups?.find((g) => g.id === "dti-core-fixed")?.requiredCredits).toBe(12);
    expect(p.requirementGroups?.find((g) => g.id === "dti-major-fixed")?.requiredCredits).toBe(30);
    const mixed = calculateGraduationProgress(["TU240", "TU241", "DTI100", "DTI107"].map((c) => planned(c)), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "dti-core-future")?.completedCredits).toBe(9);
    const complete = calculateGraduationProgress(["TU240", "DTI100", "DTI107", "DTI206"].map((c) => planned(c)), p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "dti-core-future")?.status).toBe("completed");
    expect(p.courseList?.courses.find((c) => c.code === "TU234")?.credits).toBe(1);
    expect(p.sourceNoteEn).toContain("TU234 is3 in this PDF but1");
  });

  it("keeps DTI's practical and named-minor credits in the selected route", () => {
    const p = program("science-dfc1b727dc12");
    expect(p.pathways).toHaveLength(4);
    const practical = calculateGraduationProgress([planned("DTI201"), planned("DTI300", 1), planned("DTI301", 2), planned("DTI491", 9)], p, null, null, "dti-practical");
    expect(flatten(practical.courseGroups).find((g) => g.id === "dti-route")).toMatchObject({ completedCredits: 15, status: "completed" });
    expect(flatten(practical.courseGroups).find((g) => g.id === "dti-options")?.completedCredits).toBe(0);
    const health = calculateGraduationProgress(["DTI276", "DTI376", "DTI377", "DTI378", "DTI379"].map((c) => planned(c)), p, null, null, "dti-health");
    expect(flatten(health.courseGroups).find((g) => g.id === "dti-route")).toMatchObject({ completedCredits: 15, status: "completed" });
    expect(health.completedCredits).toBe(15);
    expect(p.pathways.find((x) => x.id === "dti-health")?.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(25);
    for (const pathway of p.pathways) {
      expect(calculateGraduationProgress([], p, null, null, pathway.id).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(120);
    }
  });

  it("uses Sustainable Development's138-credit structure and28 eligible program electives", () => {
    const p = program("science-f10c8e66323f");
    expect(p.courseList?.courses).toHaveLength(272);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(39);
    expect(p.totalCredits).toBe(138);
    expect(p.requirementGroups?.find((g) => g.id === "sdt-options")?.courseCodes).toHaveLength(28);
    for (const code of ["RT277", "RT296", "RT366"]) {
      expect(p.requirementGroups?.find((g) => g.id === "sdt-options")?.courseCodes).toContain(code);
    }
    expect(p.courseList?.courses.find((c) => c.code === "RT391")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "LAS101")?.nameEn).toBe("Critical Thinking, Reading, and Writing");
    expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(138);
    const result = calculateGraduationProgress(["TU101", "TU100", "TU106", "TU107", "TU202"].map((c) => planned(c)), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "sdt-ge-options")?.status).toBe("completed");
    for (const id of ["sdt-ge-world-required", "sdt-ge-service-required"]) expect(result.requirements.find((r) => r.id === id)?.status).toBe("completed");
  });

  it("uses Food Innovation's current128-credit structure and all23 specified major courses", () => {
    const p = program("science-8da20de0ccc5");
    expect(p.totalCredits).toBe(128);
    expect(p.curriculumYear).toBe("2568");
    expect(p.courseList?.courses).toHaveLength(90);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(39);
    expect(p.courseList?.courses.find((c) => c.code === "FIN490")).toMatchObject({ credits: 6, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "FIN100")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.some((c) => c.code === "FD217")).toBe(false);
    expect(p.sourceNoteEn).toContain("2568 amendment/cohort");
    expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(128);
    const mixed = calculateGraduationProgress([planned("TU109"), planned("CIS105")], p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "fin-ge-world-selected")?.completedCredits).toBe(3);
  });

  it("keeps Food Innovation's non-English-language free-elective block separate", () => {
    const p = program("science-8da20de0ccc5");
    const result = calculateGraduationProgress([planned("CH211"), planned("AC201"), planned("EL295")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { CH211: "fin-free-language", AC201: "fin-free-general", EL295: "fin-free-language" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "fin-free-language")?.completedCredits).toBe(3);
    expect(flatten(result.courseGroups).find((g) => g.id === "fin-free-general")?.completedCredits).toBe(3);
    expect(result.completedCredits).toBe(6);
  });

  it("uses Textile Science's own135-credit structure and corrected outside-major credits", () => {
    const p = program("science-d3e7fd73a7bb");
    expect(p.totalCredits).toBe(135);
    expect(p.courseList?.courses).toHaveLength(109);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(39);
    expect(p.courseList?.courses.find((c) => c.code === "MR200")).toMatchObject({ credits: 2, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "MR206")).toMatchObject({ credits: 3, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "EC210")?.category).toBe("required");
    expect(p.courseList?.courses.find((c) => c.code === "LAS101")?.nameEn).toBe("Critical Thinking, Reading, and Writing");
    expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(135);
  });

  it("keeps Textile elective routes separate and does not turn TU234's one credit into three", () => {
    const p = program("science-d3e7fd73a7bb");
    const mixed = calculateGraduationProgress(["TG316", "TG317", "TG318", "TG326", "TG327", "TG336"].map((c) => planned(c)), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "textile-options")?.completedCredits).toBe(9);
    const complete = calculateGraduationProgress(["TG316", "TG317", "TG318", "TG376", "TG377", "TG416"].map((c) => planned(c)), p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "textile-options")?.status).toBe("completed");
    const short = calculateGraduationProgress([planned("TU234", 1)], p);
    expect(flatten(short.courseGroups).find((g) => g.id === "textile-ge-wellbeing")).toMatchObject({ completedCredits: 1, status: "missing" });
    const extra = calculateGraduationProgress([planned("TU201"), planned("TU202")], p);
    expect(flatten(extra.courseGroups).find((g) => g.id === "textile-ge-wellbeing")?.completedCredits).toBe(3);
    expect(p.sourceNoteEn).toContain("TU234 is printed as1 credit");
  });

  it("uses Environmental Science's133-credit structure and all42 compulsory courses", () => {
    const p = program("science-50a236b6efc0");
    expect(p.totalCredits).toBe(133);
    expect(p.courseList?.courses).toHaveLength(292);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(42);
    expect(p.courseList?.courses.find((c) => c.code === "ES391")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "LAS101")?.nameEn).toBe("Critical Thinking, Reading, and Writing");
    expect(p.courseList?.courses.find((c) => c.code === "ES236")?.nameEn).toBe("Population Resources and Environment");
    for (const code of ["TU109", "EL105", "LAS101", "TU155", "TU107", "EL296", "TU300"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.category, code).toBe("required");
    }
    expect(p.requirementGroups?.find((g) => g.id === "envi-specialized")?.requiredCredits).toBe(97);
    expect(p.courseList?.courses.some((c) => c.code === "ES352")).toBe(false);
    expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(133);
  });

  it("keeps Environmental Science's additional GE, major electives and field training separate", () => {
    const p = program("science-50a236b6efc0");
    const ge = p.requirementGroups!.find((g) => g.id === "envi-ge-options")!.courseCodes!.slice(0, 3);
    const major = p.requirementGroups!.find((g) => g.id === "envi-options")!.courseCodes!.slice(0, 3);
    const result = calculateGraduationProgress([...ge.map((code) => planned(code)), ...major.map((code) => planned(code)), planned("ES391", 1)], p);
    for (const id of ["envi-ge-options", "envi-options", "envi-practice"]) {
      expect(flatten(result.courseGroups).find((g) => g.id === id)?.status, id).toBe("completed");
    }
    expect(result.completedCredits).toBe(19);
    const disallowed = calculateGraduationProgress([planned("TU100")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { TU100: "envi-free" }));
    expect(flatten(disallowed.courseGroups).find((g) => g.id === "envi-free")?.completedCredits).toBe(0);
  });

  it("uses CICM's own international2567 curriculum rather than the unrelated Thai MD catalog", () => {
    const p = program("cicm-0bef042f60cd");
    expect(p.curriculumYear).toBe("2567");
    expect(p.totalCredits).toBe(254);
    expect(p.courseList?.courses).toHaveLength(131);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(75);
    expect(p.courseList?.courses.some((c) => c.code?.startsWith("MD"))).toBe(false);
    expect(p.courseList?.courses.some((c) => ["CMM031", "CMM032", "CMM125", "CMM217"].includes(c.code ?? ""))).toBe(false);
    expect(p.courseList?.courses.find((c) => c.code === "EL296")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "CMM621")).toMatchObject({ credits: 8, nameEn: "Clerkship in Internal Medicine" });
    expect(p.courseList?.courses.find((c) => c.code === "CMM207")?.nameTh).toBe("ประสบการณ์ปัจเจกวิจัยทางการแพทย์ 1");
    expect(p.pathways.map((x) => x.totalCredits)).toEqual([254, 126]);
    const bsc = p.pathways.find((x) => x.id === "cicm-ip-bsc");
    expect(bsc?.courseList?.courses).toHaveLength(59);
    expect(bsc?.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(36);
    expect(bsc?.courseList?.courses.some((c) => c.code === "CMM621")).toBe(false);
    expect(bsc?.courseList?.courses.find((c) => c.code === "CMM402")?.category).toBe("required");
    for (const [pathway, total] of [["cicm-ip-md", 254], ["cicm-ip-bsc", 126]] as const) {
      expect(calculateGraduationProgress([], p, null, null, pathway).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(total);
    }
  });

  it("keeps CICM's GE and unequal-credit foundation alternatives separate", () => {
    const p = program("cicm-0bef042f60cd");
    const result = calculateGraduationProgress([planned("LAS101"), planned("EL105"), planned("CMM123"),
      planned("CMM110"), planned("CMM111", 1), planned("CMM113", 2), planned("CMM114", 2), planned("CMM112")], p, null, null, "cicm-ip-md");
    const groups = flatten(result.courseGroups);
    expect(groups.find((g) => g.id === "cicm-ip-communication")?.completedCredits).toBe(3);
    expect(groups.find((g) => g.id === "cicm-ip-foundation")?.completedCredits).toBe(11);
    const short = calculateGraduationProgress([planned("CMM110"), planned("CMM111", 1), planned("CMM113", 2), planned("CMM104", 1), planned("CMM112")], p, null, null, "cicm-ip-md");
    expect(flatten(short.courseGroups).find((g) => g.id === "cicm-ip-foundation")).toMatchObject({ completedCredits: 10, status: "missing" });
    const arbitrary = calculateGraduationProgress([planned("AC201"), planned("TU100")], p, null, null, "cicm-ip-md");
    expect(flatten(arbitrary.courseGroups).find((g) => g.id === "cicm-ip-free")?.completedCredits).toBe(0);
  });

  it("uses PPE International's own2566 rows and numbered thesis titles", () => {
    const p = program("interdisciplinary-ef506d43f6ee");
    expect(p.courseList?.courses).toHaveLength(63);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(14);
    expect(p.courseList?.courses.some((c) => c.code === "PI478")).toBe(false);
    expect(p.courseList?.courses.find((c) => c.code === "IPI478")?.page).toBe(18);
    expect(p.courseList?.courses.find((c) => c.code === "IPI501")).toMatchObject({ credits: 2, nameEn: "Research Paper 1", category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "IPI502")).toMatchObject({ credits: 4, nameEn: "Research Paper 2", category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "IPI346")?.category).toBe("elective");
    expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(126);
  });

  it("requires two complete PPE branches and keeps the chosen minor separate", () => {
    const p = program("interdisciplinary-ef506d43f6ee");
    expect(p.pathways).toHaveLength(3);
    const mixed = calculateGraduationProgress(["IPI220", "IPI221", "IPI320", "IPI322", "IPI223", "IPI323", "IPI224", "IPI225"].map((c) => planned(c)), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "ppe-int-branches")?.completedCredits).toBe(18);
    const complete = calculateGraduationProgress(["IPI220", "IPI221", "IPI320", "IPI322", "IPI223", "IPI323", "IPI324", "IPI325"].map((c) => planned(c)), p,
      null, null, "ppe-int-philosophy-politics");
    expect(flatten(complete.courseGroups).find((g) => g.id === "ppe-int-branches")?.status).toBe("completed");
    const minor = calculateGraduationProgress(["IPI346", "IPI347", "IPI348", "IPI349", "IPI456"].map((c) => planned(c)), p,
      null, null, "ppe-int-philosophy-politics", {}, "ppe-int-minor-modern-philosophy");
    expect(flatten(minor.courseGroups).find((g) => g.id === "ppe-int-minor")?.completedCredits).toBe(15);
    expect(minor.completedCredits).toBe(15);
  });

  it("allows PPE's flexible GE distribution while requiring all five categories", () => {
    const p = program("interdisciplinary-ef506d43f6ee");
    const result = calculateGraduationProgress(["TU101", "TU109", "TU104", "TU111", "LAS104", "EL105", "TU103", "TU107", "TU106", "TU100"].map((c) => planned(c)), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "ppe-int-ge")?.completedCredits).toBe(30);
    expect(result.requirements.filter((r) => r.id.startsWith("ppe-int-ge-")).every((r) => r.status === "completed")).toBe(true);
    const noService = calculateGraduationProgress(["TU101", "TU109", "TU104", "TU111", "LAS104", "EL105", "TU103", "TU107", "TU106", "TU201"].map((c) => planned(c)), p);
    expect(noService.requirements.find((r) => r.id === "ppe-int-ge-service-required")?.status).toBe("missing");
  });

  it("separates the two Mathematics2566 catalogs and their compulsory courses", () => {
    for (const [id, size, fixed, total] of [["science-52fb4edd143e", 66, 27, 123], ["science-b7117e9447fc", 63, 30, 121]] as const) {
      const p = program(id);
      expect(p.courseList?.courses).toHaveLength(size);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(fixed);
      expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(total);
      expect(p.courseList?.courses.some((c) => ["MA111", "MA214", "AM101", "SC142"].includes(c.code ?? ""))).toBe(false);
    }
    const regular = program("science-52fb4edd143e");
    const learning = program("science-b7117e9447fc");
    expect(regular.courseList?.courses.find((c) => c.code === "MA396")).toMatchObject({ credits: 1, category: "elective" });
    for (const code of ["MA213", "MA221", "MA393"]) {
      expect(learning.courseList?.courses.find((c) => c.code === code)?.category).toBe("required");
    }
    expect(learning.courseList?.courses.find((c) => c.code === "MA253")?.nameEn).toBe("Mathematical Packages for Science of Mathematics Learning Management");
  });

  it("counts only one Mathematics programming choice and allows MA207/208 as free electives", () => {
    const p = program("science-52fb4edd143e");
    const result = calculateGraduationProgress([planned("CS103"), planned("CS104")], p);
    expect(flatten(result.courseGroups).find((g) => g.id === "math-regular-programming")?.completedCredits).toBe(3);
    expect(result.requirements.find((r) => r.id === "math-regular-programming-required")?.status).toBe("completed");
    const free = calculateGraduationProgress([planned("MA207"), planned("MA208"), planned("TU101")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { MA207: "math-regular-free", MA208: "math-regular-free", TU101: "math-regular-free" }));
    expect(flatten(free.courseGroups).find((g) => g.id === "math-regular-free")?.completedCredits).toBe(6);
  });

  it("counts Mathematics electives once when moved to the additional-elective block", () => {
    const p = program("science-b7117e9447fc");
    const result = calculateGraduationProgress([planned("MA306"), planned("MA307"), planned("MA393", 1)], p, null, null, null, {}, null,
      assignmentsFor(p.id, { MA307: "math-learning-practice-options" }));
    const groups = flatten(result.courseGroups);
    expect(groups.find((g) => g.id === "math-learning-major-options")?.completedCredits).toBe(3);
    expect(groups.find((g) => g.id === "math-learning-practice-options")?.completedCredits).toBe(3);
    expect(groups.find((g) => g.id === "math-learning-practice-required")?.completedCredits).toBe(1);
    expect(result.completedCredits).toBe(7);
  });

  it("uses the Sports Management121-credit structure including its9-credit field work", () => {
    const p = program("allied-health-09c8cb29dbe3");
    expect(p.courseList?.courses).toHaveLength(59);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(35);
    expect(p.courseList?.courses.find((c) => c.code === "SD471")?.credits).toBe(9);
    expect(calculateGraduationProgress([], p).courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(121);
    const result = calculateGraduationProgress([planned("SN214", 1), planned("SN215", 1), planned("BSC372", 2), planned("BSC375", 2), planned("BSC380", 2)], p);
    const groups = flatten(result.courseGroups);
    expect(groups.find((g) => g.id === "sm-team")?.completedCredits).toBe(1);
    expect(groups.find((g) => g.id === "sm-individual")?.completedCredits).toBe(0);
    expect(groups.find((g) => g.id === "sm-combat")?.completedCredits).toBe(0);
    expect(groups.find((g) => g.id === "sm-other-sport")?.completedCredits).toBe(0);
    expect(groups.find((g) => g.id === "sm-coaching")?.completedCredits).toBe(4);
    expect(p.sourceNoteEn).toContain("90 additional hours");
  });

  it("uses the current international BBA catalog and separates its two135-credit majors", () => {
    const combined = program("business-f78c3d202bbe");
    expect(combined.pathways.map((p) => p.id)).toEqual(["bba-int-finance", "bba-int-marketing"]);
    expect(combined.courseList?.courses).toHaveLength(161);
    expect(combined.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(22);
    for (const [id, count, majorCredits] of [["business-9525c8bcfc03", 29, 21], ["business-a1b0dc37f6cf", 34, 36]] as const) {
      const p = program(id);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(count);
      expect(p.courseList?.courses.some((c) => c.code === "BA291" || c.code === "BA335")).toBe(false);
      expect(p.courseList?.courses.find((c) => c.code === "EC312")?.credits).toBe(4);
      expect(p.courseList?.courses.find((c) => c.code === "BA341")?.credits).toBe(1.5);
      expect(p.courseList?.courses.find((c) => c.code === "BA348")?.credits).toBe(6);
      expect(p.courseList?.courses.find((c) => c.code === "AC313")?.nameEn).toBe("Cost Accounting");
      const progress = calculateGraduationProgress([], p);
      expect(progress.courseGroups.reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(135);
      expect(flatten(progress.courseGroups).find((g) => g.nameEn === "Compulsory major courses")?.requiredCredits).toBe(majorCredits);
    }
  });

  it("uses the international BBA named minor structures without duplicate outside-major credits", () => {
    const finance = program("business-9525c8bcfc03");
    const accounting = calculateGraduationProgress(["AC311", "AC312", "AC313", "AC314", "AC315"].map((c) => planned(c)),
      finance, null, null, null, {}, "bba-int-finance-accounting-minor");
    expect(flatten(accounting.courseGroups).find((g) => g.id === "bba-int-finance-optional")?.completedCredits).toBe(15);
    expect(flatten(accounting.courseGroups).find((g) => g.id === "bba-int-finance-outside-options")?.completedCredits).toBe(0);
    expect(accounting.completedCredits).toBe(15);
    const marketingMinor = calculateGraduationProgress(["MK211", "MK312", "MK321", "MK322", "MK323"].map((c) => planned(c)),
      finance, null, null, null, {}, "bba-int-finance-marketing-minor");
    expect(flatten(marketingMinor.courseGroups).find((g) => g.id === "bba-int-finance-optional")?.status).toBe("completed");
    const marketing = program("business-a1b0dc37f6cf");
    const financeMinor = calculateGraduationProgress(["FN211", "FN311", "FN312", "FN313", "FN314", "MK321"].map((c) => planned(c)),
      marketing, null, null, null, {}, "bba-int-marketing-finance-minor");
    expect(flatten(financeMinor.courseGroups).find((g) => g.id === "bba-int-marketing-finance-minor-fixed")?.completedCredits).toBe(9);
    expect(flatten(financeMinor.courseGroups).find((g) => g.id === "bba-int-marketing-finance-minor-options")?.completedCredits).toBe(6);
    expect(flatten(financeMinor.courseGroups).find((g) => g.id === "bba-int-marketing-finance-minor-supplement")?.completedCredits).toBe(3);
  });

  it("applies the selected international BBA major's free-elective restriction", () => {
    const p = program("business-a1b0dc37f6cf");
    const result = calculateGraduationProgress([planned("MK321"), planned("EC312", 4), planned("TU101")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { MK321: "bba-int-marketing-free", EC312: "bba-int-marketing-free", TU101: "bba-int-marketing-free" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "bba-int-marketing-free")?.completedCredits).toBe(4);
    expect(p.sourceNoteEn).toContain("FN281 earns no credit");
    expect(p.sourceNoteEn).toContain("May1,2025");
  });

  it("uses only the128 current Thai BAcc rows and its own42-credit core", () => {
    const p = program("business-046f33dcb3d5");
    expect(p.courseList?.courses).toHaveLength(128);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(32);
    for (const code of ["AC202", "AC291", "BA291", "BA335", "LA336", "EC426"]) {
      expect(p.courseList?.courses.some((c) => c.code === code)).toBe(false);
    }
    expect(p.courseList?.courses.find((c) => c.code === "AC312")?.nameEn).toBe("Intermediate Accounting 2");
    expect(p.courseList?.courses.find((c) => c.code === "AC496")?.credits).toBe(1.5);
    expect(p.courseList?.courses.find((c) => c.code === "BA348")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "BA322")?.nameTh).toBe("การฝึกงานธุรกิจ");
    expect(p.courseList?.courses.find((c) => c.code === "IS318")?.nameEn).toMatch(/Resource Planning$/);
    const progress = calculateGraduationProgress([], p);
    expect(progress.courseGroups.reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(135);
    expect(flatten(progress.courseGroups).find((g) => g.id === "bacc-thai-core")?.requiredCredits).toBe(42);
    expect(flatten(progress.courseGroups).find((g) => g.id === "bacc-thai-major-fixed")?.requiredCredits).toBe(33);
  });

  it("requires at least7 Thai BAcc electives and counts an extra seminar only once", () => {
    const p = program("business-046f33dcb3d5");
    const result = calculateGraduationProgress(["AC421", "AC431"].map((c) => planned(c)), p, null, null, null, {}, null,
      assignmentsFor(p.id, { AC431: "bacc-thai-optional" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "bacc-thai-major-choice")?.completedCredits).toBe(3);
    expect(flatten(result.courseGroups).find((g) => g.id === "bacc-thai-optional")?.completedCredits).toBe(3);
    expect(result.completedCredits).toBe(6);
    const sixCourses = [planned("BA346", 6), ...["AC295", "AC395", "AC495", "AC492", "AC499"].map((c) => planned(c))];
    const tooFew = calculateGraduationProgress(sixCourses, p);
    expect(flatten(tooFew.courseGroups).find((g) => g.id === "bacc-thai-optional")?.completedCredits).toBe(21);
    expect(tooFew.requirements.find((r) => r.id === "bacc-thai-optional-count")?.status).toBe("missing");
    const minor = calculateGraduationProgress([], p, null, null, null, {}, "bacc-thai-approved-minor");
    expect(minor.requirements.some((r) => r.id === "bacc-thai-optional-count")).toBe(false);
    expect(flatten(minor.courseGroups).find((g) => g.id === "bacc-thai-minor-nonoverlap")?.requiredCredits).toBe(15);
  });

  it("allows an unused alternative as extra Thai business GE and blocks accounting-major free credit", () => {
    for (const [id, prefix] of [["business-046f33dcb3d5", "bacc-thai"], ["business-76211b8033ef", "bba-thai-finance"]]) {
      const p = program(id);
      const extra = calculateGraduationProgress([planned("TU101"), planned("TU109")], p, null, null, null, {}, null,
        assignmentsFor(p.id, { TU109: `${prefix}-ge-extra` }));
      expect(extra.completedCredits).toBe(6);
      expect(flatten(extra.courseGroups).find((g) => g.id === `${prefix}-ge-extra`)?.completedCredits).toBe(3);
    }
    const p = program("business-046f33dcb3d5");
    const free = calculateGraduationProgress([planned("AC295"), planned("FN281")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { AC295: "bacc-thai-free", FN281: "bacc-thai-free" }));
    expect(flatten(free.courseGroups).find((g) => g.id === "bacc-thai-free")?.completedCredits).toBe(3);
  });

  it("uses only the104 current MD2568 course rows and its244-credit structure", () => {
    const p = program("medicine-10e158abdddc");
    expect(p.courseList?.courses).toHaveLength(104);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(70);
    expect(p.courseList?.courses.some((c) => c.code === "MD011")).toBe(false);
    expect(p.courseList?.courses.some((c) => c.code === "MD014")).toBe(false);
    expect(p.courseList?.courses.find((c) => c.code === "MD251")).toMatchObject({ credits: 4, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "MD593")?.credits).toBe(2);
    expect(p.courseList?.courses.find((c) => c.code === "MD389")?.nameEn).toMatch(/Profession III$/);
    const progress = calculateGraduationProgress([], p);
    expect(progress.totalCredits).toBe(244);
    expect(progress.courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(244);
    expect(flatten(progress.courseGroups).find((g) => g.id === "md-foundation")?.requiredCredits).toBe(83);
    expect(flatten(progress.courseGroups).find((g) => g.id === "md-professional")?.requiredCredits).toBe(118);
  });

  it("requires MD402 separately from the8 additional medical interest credits", () => {
    const p = program("medicine-10e158abdddc");
    expect(p.courseList?.courses.find((c) => c.code === "MD402")?.nameTh).toBe("เวชศาสตร์ผู้ป่วยนอก");
    expect(p.courseList?.courses.find((c) => c.code === "MD402")?.category).toBe("required");
    const progress = calculateGraduationProgress([planned("MD402", 4), planned("MD581", 2), planned("MD582", 2)], p);
    expect(flatten(progress.courseGroups).find((g) => g.id === "md-interest-year4")?.completedCredits).toBe(4);
    expect(flatten(progress.courseGroups).find((g) => g.id === "md-interest-years56")?.completedCredits).toBe(4);
    expect(p.sourceNoteEn).toContain("years5 and6 each require4");
    const free = calculateGraduationProgress([planned("EL999", 7)], p, null, null, null, {}, null,
      assignmentsFor(p.id, { EL999: "md-free" }));
    expect(flatten(free.courseGroups).find((g) => g.id === "md-free")?.completedCredits).toBe(7);
  });

  it("keeps the three BIR minors as separate126-credit routes", () => {
    const p = program("political-science-10d3efaad4f4");
    expect(p.pathways?.map((route) => route.id)).toEqual([
      "bir-minor-governance", "bir-minor-public-policy", "bir-minor-political-economy",
    ]);
    for (const [pathway, fixed, other] of [
      ["bir-minor-governance", "PI380", "PI340"],
      ["bir-minor-public-policy", "PI340", "PI392"],
      ["bir-minor-political-economy", "PI392", "PI380"],
    ]) {
      const route = p.pathways?.find((r) => r.id === pathway);
      expect(route?.courseList?.courses.find((c) => c.code === fixed)?.category).toBe("required");
      expect(route?.courseList?.courses.find((c) => c.code === other)?.category).not.toBe("required");
      const progress = calculateGraduationProgress([], p, null, null, pathway);
      expect(progress.totalCredits).toBe(126);
      expect(progress.courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(126);
      expect(flatten(progress.courseGroups).find((g) => g.id === "bir-minor-fixed")?.requiredCredits).toBe(9);
    }
  });

  it("uses one BIR wellbeing course and only other-minor electives for its outside pool", () => {
    const p = program("political-science-10d3efaad4f4");
    const progress = calculateGraduationProgress(["AH208", "EL295", "PI343", "PI344", "PI340"].map((c) => planned(c)), p, null, null, "bir-minor-governance");
    const groups = flatten(progress.courseGroups);
    expect(groups.find((g) => g.id === "bir-ge-wellbeing")?.completedCredits).toBe(3);
    expect(groups.find((g) => g.id === "bir-minor-outside")?.completedCredits).toBe(6);
    expect(groups.find((g) => g.id === "bir-minor-fixed")?.completedCredits).toBe(0);
    const gpe = p.pathways?.find((r) => r.id === "bir-minor-political-economy");
    expect(gpe?.requirementGroups?.find((g) => g.id === "bir-minor-inside")?.courseCodes).toContain("PI293");
  });

  it("uses the2564 dentistry structures and readable own Registrar titles", () => {
    for (const [id, count, fixedCount, total] of [
      ["dentistry-6291fd7042e1", 106, 97, 234],
      ["dentistry-42e015886aad", 110, 98, 236],
    ] as const) {
      const p = program(id);
      expect(p.curriculumYear).toBe("2564");
      expect(p.courseList?.courses).toHaveLength(count);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(fixedCount);
      expect(p.courseList?.courses.find((c) => c.code === "TU100")?.nameTh).toBe("พลเมืองกับการลงมือแก้ปัญหา");
      expect(p.courseList?.courses.find((c) => c.code === "DS461")?.nameEn).toMatch(/CLINIC 1$/);
      expect(p.courseList?.courses.find((c) => c.code === "DS671")?.nameTh).toMatch(/2$/);
      const progress = calculateGraduationProgress([], p);
      expect(progress.totalCredits).toBe(total);
      expect(progress.courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(total);
      const elective = flatten(calculateGraduationProgress([planned("DS691", 2), planned("DS692", 2)], p).courseGroups)
        .find((g) => g.nameEn === "Professional elective (choose 1)");
      expect(elective?.completedCredits).toBe(2);
      expect(p.requirements.find((r) => r.courseCodes?.includes("DS691"))?.requiredCourses).toBe(1);
    }
  });

  it("retains the bilingual dentistry medical courses still pending in Registrar", () => {
    const p = program("dentistry-42e015886aad");
    expect(p.courseList?.courses.find((c) => c.code === "CMM236")?.nameEn).toBe("Neurosciences 1");
    expect(p.courseList?.courses.find((c) => c.code === "CMM237")?.nameEn).toBe("Neurosciences 2");
    expect(p.courseList?.courses.find((c) => c.code === "CMM201")?.nameEn).toBe("GREATS Educational Experience for Medical Students 1");
    const medical = flatten(calculateGraduationProgress([], p).courseGroups).find((g) => g.id === "dds-bilingual-2-1-2");
    expect(medical?.requiredCredits).toBe(41);
    expect(p.courseList?.courses.find((c) => c.code === "TU107")?.category).not.toBe("required");
    expect(p.sourceNoteEn).toContain("cohort applicability remain unconfirmed");
  });

  it("blocks TU general education and known foundational science from dentistry free electives", () => {
    const id = "dentistry-6291fd7042e1";
    const p = program(id);
    const result = calculateGraduationProgress([planned("TU999"), planned("SC136")], p, null, null, null, {}, null,
      assignmentsFor(id, { TU999: "dds-thai-3", SC136: "dds-thai-3" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "dds-thai-3")?.completedCredits).toBe(0);
  });

  it("restores the two14-credit optometry clerkships and the zero-credit examination", () => {
    const p = program("cicm-c6d76b5ca4ac");
    expect(p.curriculumYear).toBe("2566");
    expect(p.courseList?.courses).toHaveLength(68);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(65);
    for (const code of ["CMO651", "CMO652"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({ credits: 14, category: "required" });
    }
    expect(p.courseList?.courses.find((c) => c.code === "CMO000")?.credits).toBe(0);
    expect(p.courseList?.courses.find((c) => c.code === "CMO522")?.nameEn).toBe("Optometry Clinic 2");
    expect(p.courseList?.courses.find((c) => c.code === "CMO542")?.nameEn).toBe("Research Project 2");
    const progress = calculateGraduationProgress([planned("CMO651", 14), planned("CMO652", 14)], p);
    expect(progress.totalCredits).toBe(203);
    expect(progress.courseGroups.reduce((sum, g) => sum + (g.requiredCredits ?? 0), 0)).toBe(203);
    expect(flatten(progress.courseGroups).find((g) => g.id === "od-professional")?.completedCredits).toBe(28);
  });

  it("allows approved university electives beyond the three optometry examples", () => {
    const id = "cicm-c6d76b5ca4ac";
    const result = calculateGraduationProgress([planned("CS999", 6)], program(id), null, null, null, {}, null,
      assignmentsFor(id, { CS999: "od-free" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "od-free")?.completedCredits).toBe(6);
  });

  it("does not append following courses or section headings to reviewed titles", () => {
    const ar = CURRICULUM_PROGRAMS.find((p) => p.sourceDocument === "Architecture-and-Planning/BSc-Architecture-2566.pdf");
    expect(ar?.courseList?.courses.find((c) => c.code === "AR213")?.nameEn).toBe("Architectural Theory and Concept 1");
    expect(ar?.courseList?.courses.find((c) => c.code === "AR313")?.nameTh).toBe("ทฤษฎีและแนวความคิดสถาปัตยกรรม 2");
    const dsi = CURRICULUM_PROGRAMS.find((p) => p.sourceDocument === "Interdisciplinary-Studies/DSI-Data-Science-Innovation-2566.pdf");
    expect(dsi?.courseList?.courses.find((c) => c.code === "DSI214")?.nameEn).toBe("Information Technology and Data Innovation for Strategic Management");
    expect(dsi?.courseList?.courses.find((c) => c.code === "DSI314")?.nameTh).toBe("โครงงานด้านการวิเคราะห์ข้อมูลสำหรับธุรกิจ");
    expect(dsi?.courseList?.courses.find((c) => c.code === "DSI443")?.nameEn).toBe("Multimedia Mining");
  });

  it("keeps DBTM's bachelor catalog separate from the master degree and checks each elective area", () => {
    for (const id of ["architecture-a6670f399eed", "architecture-7c50f6143a2f"]) {
      const p = program(id);
      expect(p.curriculumYear).toBe("2566");
      expect(p.sourceNoteEn).toContain("council meeting5/2566");
      expect(p.sourceNoteEn).toContain("all26 DBT codes/credits");
      expect(p.courseList?.courses).toHaveLength(36);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(30);
      expect(p.courseList?.courses.some((c) => c.code === "DBT611")).toBe(false);
      expect(p.courseList?.courses.find((c) => c.code === "DBT243")).toMatchObject({ credits: 0, category: "required" });
      expect(p.courseList?.courses.find((c) => c.code === "DBT346")).toMatchObject({ credits: 9, category: "required" });
      expect(p.courseList?.courses.find((c) => c.code === "DBT416")?.category).toBe("choice");
      const alternatives = calculateGraduationProgress(["DBT416", "DBT417", "DBT425", "DBT426", "DBT237", "DBT238"].map((c) => planned(c)), p);
      expect(alternatives.completedCredits).toBe(9);
      expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(120);
    }
  });

  it("uses Architecture's complete compulsory list and separate elective/minor totals", () => {
    for (const id of ["architecture-de5e58ed3f85", "architecture-ee3df146c8fc"]) {
      const p = program(id);
      expect(p.courseList?.courses).toHaveLength(62);
      expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(37);
      expect(p.courseList?.courses.find((c) => c.code === "AR316")?.nameEn).toBe("Architectural Design 4");
      expect(p.courseList?.courses.find((c) => c.code === "AR421")?.nameEn).toBe("Materials and Construction Technology 3");
      expect(p.courseList?.courses.find((c) => c.code === "LN342")?.category).not.toBe("required");
      for (const [pathway, credits] of [["elective-route", 146], ["minor-route", 152]] as const) {
        const result = calculateGraduationProgress([], p, null, null, pathway);
        expect(result.totalCredits).toBe(credits);
        expect(result.courseGroups.reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(credits);
      }
      const mixedMinor = calculateGraduationProgress(["AR272", "AR273", "LN241", "IA351", "LN342"].map((c) => planned(c)), p, null, null, "minor-route");
      expect(flatten(mixedMinor.courseGroups).find((g) => g.id === "ar-optional")?.completedCredits).toBe(6);
    }
  });

  it("requires Real Estate's zero-credit practicum when the design practice route is used", () => {
    const p = program("architecture-b9d0a0ef5077");
    expect(p.courseList?.courses.find((c) => c.code === "RD315")?.category).toBe("choice");
    expect(p.courseList?.courses.find((c) => c.code === "RD392")?.credits).toBe(0);
    const incomplete = calculateGraduationProgress([planned("RD315", 6), planned("RD382")], p, null, null, "elective-route");
    expect(incomplete.requirements.find((r) => r.id === "rd-practice-completion")?.status).toBe("missing");
    const complete = calculateGraduationProgress([planned("RD315", 6), planned("RD382"), planned("RD392", 0)], p, null, null, "elective-route");
    expect(complete.requirements.find((r) => r.id === "rd-practice-completion")?.status).toBe("completed");
    const fulltime = calculateGraduationProgress([planned("RD391", 9)], p, null, null, "minor-route");
    expect(fulltime.requirements.find((r) => r.id === "rd-practice-completion")?.status).toBe("completed");
    expect(flatten(fulltime.courseGroups).find((g) => g.id === "rd-practice")?.status).toBe("completed");
  });

  it("uses Urban Planning's component totals and separates the Political Science minor", () => {
    const p = program("architecture-cf2d024bf290");
    expect(p.courseList?.courses).toHaveLength(70);
    expect(p.courseList?.courses.find((c) => c.code === "UP457")?.category).toBe("required");
    expect(p.courseList?.courses.find((c) => c.code === "UP261")?.category).not.toBe("required");
    for (const [pathway, credits] of [["elective-route", 136], ["minor-route", 142]] as const) {
      const result = calculateGraduationProgress([], p, null, null, pathway);
      expect(result.courseGroups.reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(credits);
    }
    const minor = calculateGraduationProgress(["PO211", "PO241", "PO361", "PO368", "PO418"].map((c) => planned(c)), p, null, null, "minor-route");
    expect(flatten(minor.courseGroups).find((g) => g.id === "up-optional")?.status).toBe("completed");
  });

  it("restores Civil's genuine table rows and all three engineering routes", () => {
    const p = program("engineering-650e4ffbc855");
    expect(p.courseList?.courses).toHaveLength(114);
    for (const code of ["CE381", "CE382", "CE390", "CE491", "CE458", "CE597"]) {
      expect(p.courseList?.courses.some((c) => c.code === code), code).toBe(true);
    }
    expect(p.courseList?.courses.find((c) => c.code === "CE390")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "CE592")).toMatchObject({ credits: 9, category: "choice" });
    expect(p.courseList?.courses.some((c) => c.code === "CE490")).toBe(false);
    expect(p.focusOptions).toHaveLength(3);
    const onlyElectives = calculateGraduationProgress(["CE414", "CE415", "CE424", "CE425", "CE426"].map((c) => planned(c)), p);
    expect(onlyElectives.requirements.find((r) => r.id === "ce-route-required")?.status).toBe("missing");
    const internship = calculateGraduationProgress([planned("CE592", 9), planned("CE414"), planned("CE415")], p);
    expect(flatten(internship.courseGroups).find((g) => g.id === "ce-route")?.status).toBe("completed");
  });

  it("requires Mechanical's zero-credit seminar within its project route", () => {
    const p = program("engineering-fa99fe0b64e2");
    expect(p.courseList?.courses).toHaveLength(94);
    expect(p.courseList?.courses.find((c) => c.code === "ME380")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "ME480")).toMatchObject({ credits: 0, category: "choice" });
    expect(p.courseList?.courses.some((c) => c.code === "ME489")).toBe(true);
    expect(p.courseList?.courses.some((c) => c.code === "ME290")).toBe(false);
    const incomplete = calculateGraduationProgress([planned("ME481"), planned("ME324"), planned("ME325"), planned("ME326")], p);
    expect(incomplete.requirements.find((r) => r.id === "me-route-required")?.status).toBe("missing");
    const complete = calculateGraduationProgress([planned("ME480", 0), planned("ME481"), planned("ME324"), planned("ME325"), planned("ME326")], p);
    expect(complete.requirements.find((r) => r.id === "me-route-required")?.status).toBe("completed");
    expect(flatten(complete.courseGroups).find((g) => g.id === "me-route")?.status).toBe("completed");
  });

  it("keeps Electrical branch requirements conditional and enforces the common GE choices", () => {
    const p = program("engineering-6ae172b33e83");
    expect(p.courseList?.courses).toHaveLength(92);
    expect(p.courseList?.courses.find((c) => c.code === "LE300")).toMatchObject({ credits: 1, category: "required" });
    expect(p.courseList?.courses.find((c) => c.code === "LE360")?.category).toBe("choice");
    expect(p.courseList?.courses.find((c) => c.code === "LE311")?.category).toBe("choice");
    expect(p.focusOptions).toHaveLength(3);
    const power = calculateGraduationProgress([], p, null, null, null, {}, "le-branch-power");
    const communication = calculateGraduationProgress([], p, null, null, null, {}, "le-branch-communication");
    expect(power.requirements.find((r) => r.id === "le-branch-power-required")?.missingCourseCodes).toContain("LE360");
    expect(power.requirements.some((r) => r.id === "le-branch-communication-required")).toBe(false);
    expect(communication.requirements.find((r) => r.id === "le-branch-communication-required")?.missingCourseCodes).toContain("CN361");
    const alternatives = calculateGraduationProgress(["TU101", "TU109", "TU102", "TU106", "CHE106", "TU107"].map((c) => planned(c)), p);
    expect(alternatives.completedCredits).toBe(9);
    for (const item of [p, program("engineering-fa99fe0b64e2"), program("engineering-650e4ffbc855")]) {
      expect(item.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(item.totalCredits);
    }
  });

  it("uses Journalism's five GE minima, complete domain pairs and six major structures", () => {
    const p = program("journalism-808032ba4732");
    expect(p.courseList?.courses).toHaveLength(207);
    expect(p.courseList?.courses.find((c) => c.code === "JC491")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "JC301")).toBeUndefined();
    expect(p.requirements.find((r) => r.id === "jc-core-required")?.courseCodes).toHaveLength(7);
    expect(p.focusOptions).toHaveLength(6);
    for (const [id, credits] of [["global", 9], ["aesthetics", 9], ["science", 3], ["wellbeing", 6], ["service", 3]] as const) {
      expect(p.requirementGroups?.find((g) => g.id === `jc-ge-${id}`)?.requiredCredits).toBe(credits);
    }
    const mixed = calculateGraduationProgress([planned("JC205"), planned("JC208")], p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "jc-domain-fixed")?.completedCredits).toBe(3);
    const pair = calculateGraduationProgress([planned("JC205"), planned("JC207")], p);
    expect(flatten(pair.courseGroups).find((g) => g.id === "jc-domain-fixed")?.status).toBe("completed");
    const mixedMajors = calculateGraduationProgress(["JC211", "JC212", "JC221", "JC224"].map((c) => planned(c)), p);
    expect(flatten(mixedMajors.courseGroups).find((g) => g.id === "jc-major")?.completedCredits).toBe(6);
    const film = p.focusOptions?.find((f) => f.id === "jc-major-film");
    expect(film?.requirementGroups?.find((g) => g.id === "jc-major-film-fixed")?.requiredCredits).toBe(4);
    expect(film?.requirementGroups?.find((g) => g.id === "jc-major-film-electives")?.requiredCredits).toBe(23);
  });

  it("requires Data Science's internship and all three project/cooperative courses", () => {
    const p = program("interdisciplinary-65ac672f82c5");
    expect(p.courseList?.courses).toHaveLength(60);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(27);
    expect(p.courseList?.courses.find((c) => c.code === "DSI202")?.nameEn).toBe("Full Stack Software Development");
    for (const [code, credits] of [["DSI380", 1], ["DSI381", 3], ["DSI480", 6], ["DSI490", 3]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({ credits, category: "required" });
    }
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(130);
    const incomplete = calculateGraduationProgress([planned("DSI480", 6)], p);
    expect(incomplete.requirements.find((r) => r.id === "dsi-projects-required")?.missingCourseCodes).toEqual(["DSI381", "DSI490"]);
    const complete = calculateGraduationProgress([planned("DSI381"), planned("DSI480", 6), planned("DSI490")], p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "dsi-projects")?.status).toBe("completed");
  });

  it("separates Textile and Fashion compulsory courses and restores the complete English options", () => {
    const textile = program("fine-arts-7384647700c1");
    const fashion = program("fine-arts-ebf62fa28284");
    expect(textile.courseList?.courses).toHaveLength(273);
    expect(fashion.courseList?.courses).toHaveLength(271);
    for (const p of [textile, fashion]) {
      expect(p.curriculumYear).toBe("2566");
      expect(p.courseList?.courses.find((c) => c.code === "TFD300")?.credits).toBe(1);
      expect(p.courseList?.courses.find((c) => c.code === "EG231")?.credits).toBe(3);
      expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(127);
    }
    expect(textile.courseList?.courses.some((c) => c.code === "FSD462")).toBe(false);
    expect(fashion.courseList?.courses.some((c) => c.code === "TTD312")).toBe(false);
    expect(textile.courseList?.courses.find((c) => c.code === "TTD462")?.credits).toBe(6);
    expect(fashion.courseList?.courses.find((c) => c.code === "FSD462")?.credits).toBe(6);
    for (const code of ["TTD311", "TTD312", "TTD313", "TTD314"]) {
      expect(textile.courseList?.courses.find((c) => c.code === code)?.category).toBe("choice");
    }
    const emphasis = calculateGraduationProgress([planned("TTD311"), planned("TTD312")], textile);
    expect(emphasis.requirements.find((r) => r.id === "tfd-textile-emphasis-required")?.status).toBe("completed");
    expect(flatten(emphasis.courseGroups).find((g) => g.id === "tfd-textile-emphasis")?.completedCredits).toBe(6);
  });

  it("keeps the English GE amendment conditional on entrant cohort", () => {
    const p = program("liberal-arts-cb8d0ea97cfd");
    expect(p.courseList?.courses).toHaveLength(42);
    expect(p.courseList?.courses.find((c) => c.code === "EG386")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "EL105")?.category).toBe("choice");
    expect(p.focusOptions?.map((f) => f.id)).toEqual(["eg-cohort-2566-2567", "eg-cohort-2568-onward"]);
    const earlier = calculateGraduationProgress([], p, null, null, null, {}, "eg-cohort-2566-2567");
    const current = calculateGraduationProgress([], p, null, null, null, {}, "eg-cohort-2568-onward");
    expect(earlier.requirements.some((r) => r.id === "eg-ge-el105-required")).toBe(false);
    expect(current.requirements.find((r) => r.id === "eg-ge-el105-required")?.missingCourseCodes).toEqual(["EL105"]);
    for (const id of ["eg-free", "eg-outside"]) {
      const progress = calculateGraduationProgress([planned("TU155")], p, null, null, null, {}, null,
        { [courseGroupAssignmentKey(p.id, null, null, "TU155")]: id });
      expect(flatten(progress.courseGroups).find((g) => g.id === id)?.completedCredits).toBe(0);
    }
  });

  it("uses each course's own credit cell for practical, internship and fractional-credit courses", () => {
    const checks: [string, Record<string, number>][] = [
      ["allied-health-b256ecff5373", { BSC462: 6 }],
      ["engineering-b2d5e011e2d2", { DE390: 1, DE499: 9 }],
      ["engineering-06520564d4d4", { EI400: 1 }],
      ["interdisciplinary-e58d85673e0a", { CIS112: 3, TU234: 1, ICF360: 1, ICF460: 3, DIN430: 4, SI361: 3, ICF426: 3, SI376: 1 }],
      ["business-b27c023992bb", { BI304: 1.5 }],
      ["business-aa0e020f3dcd", { BI304: 1.5 }],
    ];
    for (const [id, values] of checks) {
      const p = program(id);
      for (const [code, credits] of Object.entries(values)) {
        expect(p.courseList?.courses.find((c) => c.code === code)?.credits, `${id}/${code}`).toBe(credits);
      }
    }
    const logistics = CURRICULUM_PROGRAMS.find((p) => p.courseList?.sourceDocument === "Thammasat-Business-School/BBA-Thai-2566.pdf"
      && p.courseList.courses.some((c) => c.code === "LO498"));
    expect(logistics?.courseList?.courses.find((c) => c.code === "LO498")?.credits).toBe(3);
    const operations = CURRICULUM_PROGRAMS.find((p) => p.courseList?.sourceDocument === "Thammasat-Business-School/BBA-Thai-2566.pdf"
      && p.courseList.courses.some((c) => c.code === "OM319"));
    expect(operations?.courseList?.courses.find((c) => c.code === "OM319")?.credits).toBe(3);
  });

  it("uses Software Engineering's three complete routes and compulsory alternatives", () => {
    const p = program("engineering-5030cd7083f0");
    expect(p.courseList?.courses).toHaveLength(56);
    expect(p.courseList?.courses.find((c) => c.code === "SF403")?.credits).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "SF407")?.credits).toBe(9);
    expect(p.courseList?.courses.find((c) => c.code === "CN310")?.category).toBe("required");
    expect(p.courseList?.courses.find((c) => c.code === "CN240")?.category).toBe("choice");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(129);
    expect(p.focusOptions).toHaveLength(3);
    const onlyElectives = calculateGraduationProgress(["CN341", "CN351", "CN418", "SF411"].map((c) => planned(c)), p);
    expect(onlyElectives.requirements.find((r) => r.id === "se-route-required")?.status).toBe("missing");
    const complete = calculateGraduationProgress([planned("SF404", 1), planned("SF405", 2), planned("CN341"), planned("CN351")], p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "se-route")?.status).toBe("completed");
    expect(complete.requirements.find((r) => r.id === "se-route-required")?.status).toBe("completed");
    const bothAlternatives = calculateGraduationProgress([planned("CN204"), planned("SF250")], p);
    expect(bothAlternatives.completedCredits).toBe(3);
  });

  it("uses Physical Therapy's 2569 professional blocks and GE alternatives", () => {
    const p = program("allied-health-d2c692308b76");
    expect(p.courseList?.courses).toHaveLength(50);
    expect(p.courseList?.courses.filter((c) => c.code?.startsWith("PP") && c.category === "required")).toHaveLength(40);
    expect(p.courseList?.courses.find((c) => c.code === "PP491")?.nameEn).toBe("Clinical Practice in Physical Therapy 5");
    expect(p.courseList?.courses.some((c) => c.code === "AH206")).toBe(false);
    for (const [id, credits] of [["pt-ge", 24], ["pt-foundation", 12], ["pt-major", 70], ["pt-practice", 20]] as const) {
      expect(p.requirementGroups?.find((g) => g.id === id)?.requiredCredits).toBe(credits);
    }
    const progress = calculateGraduationProgress(["TU109", "CIS105", "TU108", "TU242"].map((c) => planned(c)), p);
    expect(progress.completedCredits).toBe(6);
  });

  it("uses Nursing's approved 2566 structure and preserves compulsory and free-elective rules", () => {
    const p = program("nursing-d825e66320cf");
    expect(p.curriculumYear).toBe("2566");
    expect(p.courseList?.courses).toHaveLength(50);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(47);
    expect(p.courseList?.courses.find((c) => c.code === "EL105")?.nameTh).toBe("ทักษะการสื่อสารทางภาษาอังกฤษ");
    expect(p.courseList?.courses.find((c) => c.code === "NS392")?.nameEn).toBe("Practicum in Nursing Care of Adults and the Elderly 2");
    for (const [id, credits] of [["ns-ge", 30], ["ns-specialized", 95], ["ns-theory", 42], ["ns-practicum", 36], ["ns-free", 6]] as const) {
      expect(p.requirementGroups?.find((g) => g.id === id)?.requiredCredits).toBe(credits);
    }
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(131);
    const requiredGe = p.requirements.find((r) => r.id === "ns-ge-fixed-required");
    expect(requiredGe?.courseCodes).toEqual(expect.arrayContaining(["TU107", "TU155"]));
    expect(requiredGe?.requiredCourses).toBeUndefined();
    for (const [code, expected] of [["NS131", 3], ["TU155", 0]] as const) {
      const progress = calculateGraduationProgress([planned(code)], p, null, null, null, {}, null,
        { [courseGroupAssignmentKey(p.id, null, null, code)]: "ns-free" });
      expect(flatten(progress.courseGroups).find((g) => g.id === "ns-free")?.completedCredits).toBe(expected);
    }
    expect(p.sourceNoteEn).toContain("C or better");
  });

  it("uses SIIT course-definition credits for laboratory, project and training courses", () => {
    const checks: Record<string, number> = {
      GTS302: 1, GTS303: 2, SCS176: 1, SCS186: 1, BAS212: 3, BAS411: 3,
      CES282: 1, CES407: 4, CES408: 5, CHS489: 5, CSS403: 5, DES403: 5,
      EES270: 1, EES499: 3, IES406: 9, MES404: 4, MES405: 2,
    };
    for (const p of CURRICULUM_PROGRAMS.filter((p) => p.facultyId === "siit")) {
      for (const scope of [p, ...p.pathways]) {
        for (const c of scope.courseList?.courses ?? []) {
          if (c.code && c.code in checks) expect(c.credits, `${p.id}/${c.code}`).toBe(checks[c.code]);
          expect(c.nameEn).not.toMatch(/IESxxx/);
        }
      }
    }
  });

  it("uses clean Sociology and Anthropology table names and preserves block exclusions", () => {
    const p = program("sociology-454c741b4a3d");
    expect(p.courseList?.courses).toHaveLength(319);
    expect(p.courseList?.courses.some((c) => c.code === "EC214")).toBe(false);
    expect(p.courseList?.courses.find((c) => c.code === "SA419")?.nameEn).toBe("Individual Study (practice)");
    expect(p.courseList?.courses.find((c) => c.code === "AN447")?.nameTh).toBe("เส้นทางการค้าและมรดกวัฒนธรรม");
    for (const groupId of ["soc-anth-faculty-electives", "soc-anth-minor", "soc-anth-free-electives"]) {
      const code = "TU121";
      const progress = calculateGraduationProgress([planned(code)], p, null, null, null, {}, null,
        { [courseGroupAssignmentKey(p.id, null, null, code)]: groupId });
      expect(flatten(progress.courseGroups).find((g) => g.id === groupId)?.completedCredits).toBe(0);
    }
  });

  it("restores SUMA internship and experiential-learning credits and prevents 1XX free electives", () => {
    const p = program("interdisciplinary-382f2e30f231");
    for (const [code, credits] of [["SDG402", 3], ["SDG403", 12], ["SDG316", 1], ["SDG317", 2], ["SDG318", 3]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(credits);
    }
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(126);
    const progress = calculateGraduationProgress([planned("XX123")], p, null, null, null, {}, null,
      { [courseGroupAssignmentKey(p.id, null, null, "XX123")]: "suma-free" });
    expect(flatten(progress.courseGroups).find((g) => g.id === "suma-free")?.completedCredits).toBe(0);
    expect(p.sourceNoteEn).toContain("p10 heading prints 93");
  });

  it("keeps the revised 2570 framework out of the older GE directory", () => {
    const excluded = [
      "College-of-Innovation/BSc-Digital-Transformation-Innovation-International-2570.pdf",
      "Interdisciplinary-Studies/SUMA-Curriculum-2569.pdf",
      "Liberal-Arts/IGC-Curriculum-SIP-2026-10.pdf",
    ];
    expect(generalEducationCatalog.provenance.excludedRevisedFrameworkDocuments).toEqual(excluded);
    expect(generalEducationCatalog.courses.every((c) => c.sourceDocuments.every((d) => !excluded.includes(d)))).toBe(true);
    expect(generalEducationCatalog.courses.find((c) => c.code === "TU110")?.nameEn).not.toBe("AI and Data Science for Sustainable Development");
  });

  it("uses the full Cardiothoracic course definitions and records the study-plan discrepancy", () => {
    const p = program("cicm-8fc1000ee7a2");
    expect(p.curriculumYear).toBe("2566");
    expect(p.totalCredits).toBe(135);
    expect(p.courseList?.courses).toHaveLength(52);
    for (const code of ["CMC491", "CMC492", "CMC493", "CMC494"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(4);
      expect(p.courseList?.courses.find((c) => c.code === code)?.category).toBe("elective");
    }
    expect(p.courseList?.courses.find((c) => c.code === "CMN112")?.credits).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "CMC384")?.credits).toBe(4);
    expect(p.courseList?.courses.find((c) => c.code === "CMC192")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "CMC366")?.credits).toBe(2);
    expect(p.courseList?.courses.find((c) => c.code === "CMC000")?.credits).toBe(0);
    expect(p.courseList?.courses.find((c) => c.code === "LAS101")?.category).toBe("required");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(135);
    expect(p.sourceNoteEn).toContain("CMC366 is 2 credits");
  });

  it("applies the approved Learning Sciences amendments and restores numbered titles", () => {
    const p = program("learning-sciences-82b338010b3f");
    expect(p.totalCredits).toBe(129);
    expect(p.courseList?.courses.find((c) => c.code === "LSE338")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "LSE338")?.category).toBe("elective");
    expect(p.courseList?.courses.some((c) => c.code === "TU155")).toBe(false);
    for (const [code, level] of [["EL200", 1], ["EL300", 2], ["LSE261", 1], ["LSE262", 2], ["LSE361", 3], ["LSE481", 1], ["LSE482", 2]] as const) {
      const c = p.courseList?.courses.find((c) => c.code === code);
      expect(c?.nameEn).toMatch(new RegExp(` ${level}$`));
      expect(c?.category).toBe("required");
    }
    expect(p.requirements.find((r) => r.id === "lse-core-required")?.courseCodes).toHaveLength(21);
    expect(p.requirementGroups?.find((g) => g.id === "lse-free")?.requiredCredits).toBe(9);
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(129);
    expect(p.sourceNoteEn).toContain("permits 100-level GE as free electives");
  });

  it("keeps Human Potential GE choices, major electives and Psychology minor distinct", () => {
    const p = program("learning-sciences-199651d1bbd2");
    expect(p.totalCredits).toBe(126);
    expect(p.courseList?.courses.find((c) => c.code === "HPW482")?.credits).toBe(9);
    expect(p.courseList?.courses.find((c) => c.code === "HPW330")?.nameEn).toMatch(/WELL-BEING$/);
    expect(p.courseList?.courses.find((c) => c.code === "HPW533")?.nameTh).not.toContain("3-0-6");
    expect(p.courseList?.courses.find((c) => c.code === "HPW533")?.nameEn).toMatch(/PROGRAM STAKEHOLDERS$/);
    expect(p.requirements.find((r) => r.id === "hpw-minor-required")?.courseCodes).toHaveLength(6);
    expect(p.requirements.find((r) => r.id === "hpw-ge-wellbeing-choice")?.requiredCourses).toBe(2);
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(126);
    for (const code of ["HPW310", "HPW320", "TU100", "TU200"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.category).not.toBe("required");
    }
  });

  it("uses the approved new dXI international curriculum with its own 2570 GE rules", () => {
    const p = program("innovation-cc07fde39ebb");
    expect(p.curriculumYear).toBe("2570");
    expect(p.totalCredits).toBe(120);
    expect(p.courseList?.courses).toHaveLength(59);
    expect(p.courseList?.courses.every((c) => c.credits !== null)).toBe(true);
    expect(p.courseList?.courses.find((c) => c.code === "DX300")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "CIT300")?.category).toBe("required");
    expect(p.courseList?.courses.find((c) => c.code === "DX479")?.category).toBe("choice");
    expect(p.courseList?.courses.find((c) => c.code === "TU110")?.nameEn).toBe("AI and Data Science for Sustainable Development");
    expect(p.requirements.find((r) => r.id === "dxi-core-required")?.courseCodes).toHaveLength(23);
    expect(p.requirements.find((r) => r.id === "dxi-ge-science-choose-one")?.requiredCourses).toBe(1);
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(120);
    const otherYear = calculateGraduationProgress([planned("TU100")], p);
    expect(flatten(otherYear.courseGroups).find((g) => g.id === "dxi-ge")?.completedCredits).toBe(0);
  });

  it("uses the complete IGC 2570 course table and fractional-size internship block", () => {
    const p = program("liberal-arts-80265ea2e15a");
    expect(p.curriculumYear).toBe("2570");
    expect(p.totalCredits).toBe(125);
    expect(p.courseList?.courses).toHaveLength(83);
    expect(p.courseList?.courses.every((c) => c.credits !== null)).toBe(true);
    for (const [code, credits] of [["IGC391", 1], ["IGC392", 1], ["IGC393", 3], ["IGC217", 1], ["IGC233", 1]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(credits);
    }
    for (const code of ["IGC319", "IGC414", "IGC353", "IGC377", "IGC492", "IGC493"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.category).toBe("choice");
    }
    for (const code of ["IGC310", "IGC470"]) expect(p.courseList?.courses.some((c) => c.code === code)).toBe(false);
    expect(p.requirements.find((r) => r.id === "igc-ge-select-three")?.requiredCourses).toBe(3);
    expect(p.requirements.find((r) => r.id === "igc-intercultural-choice")?.requiredCourses).toBe(2);
  });

  it.each(["social-administration-f2787d8571f4", "social-administration-fd182dd059a3"])("keeps Social Work menus optional for %s", (id) => {
    const p = program(id);
    expect(p.courseList?.courses.filter((c) => c.category === "required").reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(72);
    for (const code of ["SW235", "SW236", "SW245", "SW365", "SW497"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.category).toBe("choice");
    }
    expect(p.requirements.find((r) => r.id === "sw-supplement-choice")?.requiredCourses).toBe(2);
    expect(p.requirements.find((r) => r.id === "sw-applied-choice")?.requiredCourses).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "SW301")?.credits).toBe(9);
    expect(p.courseList?.courses.find((c) => c.code === "SW401")?.credits).toBe(9);
  });

  it("restores the separate Sports Coaching courses behind the printed SN333 collision", () => {
    const p = program("allied-health-b256ecff5373");
    expect(p.courseList?.courses.find((c) => c.code === "SN333")).toMatchObject({ credits: 1, nameEn: "Aerobic Dance", category: "choice" });
    expect(p.courseList?.courses.find((c) => c.code === "BSC330")).toMatchObject({ credits: 2, category: "required", sourceDocument: "Official-Web-Source-Pages/Registrar-Sports-Coaching-2567-Current.html" });
  });

  it("restores distinct Lampang design rows instead of merging repeated English codes", () => {
    const p = program("interdisciplinary-e58d85673e0a");
    for (const [code, credits, nameEn] of [
      ["DIN431", 9, "Capstone Design Project"], ["DIN432", 2, "Design Report and Presentation"],
      ["ICF231", 3, "Wood Materials Techniques in Product Design"], ["ICF232", 3, "Metallurgical Materials Techniques in Product Design"],
    ] as const) expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({ credits, nameEn });
  });

  it("preserves Chinese and Thai Accounting fractional credits", () => {
    const chinese = program("liberal-arts-9604ae2ce2f5");
    for (const code of ["CH101", "CH102", "CH111", "CH112"]) expect(chinese.courseList?.courses.find((c) => c.code === code)?.credits).toBe(1.5);
    const accounting = program("business-046f33dcb3d5");
    for (const code of ["AC296", "AC396", "AC496", "BA341", "BA342", "BA343", "BA344"]) expect(accounting.courseList?.courses.find((c) => c.code === code)?.credits).toBe(1.5);
  });

  it("keeps Public Health elective titles separate and restores the required field practice", () => {
    for (const id of ["public-health-16585c3bb6f1", "public-health-acde7991b9d4"]) {
      const p = program(id);
      expect(p.courseList?.courses.find((c) => c.code === "PB391")).toMatchObject({ credits: 1, category: "required" });
      expect(p.courseList?.courses.find((c) => c.code === "PB266")).toMatchObject({ credits: 3, nameEn: "Human Ecology", category: "elective" });
    }
    expect(program("public-health-4357bb635fb4").courseList?.courses.find((c) => c.code === "OC492")).toMatchObject({ credits: 3, category: "required" });
  });

  it("requires Sociology's named English course in addition to two outside options", () => {
    const p = program("sociology-454c741b4a3d");
    const result = calculateGraduationProgress([planned("PY200"), planned("GE121"), planned("EC210")], p);
    expect(result.requirements.find((r) => r.id === "soc-anth-outside-faculty")?.status).not.toBe("completed");
    expect(result.requirements.find((r) => r.id === "soc-anth-outside-choice")?.requiredCourses).toBe(2);
    const complete = calculateGraduationProgress([planned("EL281"), planned("PY200"), planned("GE121")], p);
    expect(complete.requirements.find((r) => r.id === "soc-anth-outside-faculty")?.status).toBe("completed");
  });

  it("excludes research and technical identifiers from the course catalog", () => {
    const codes = new Set(CURRICULUM_PROGRAMS.flatMap((p) => [
      ...(p.courseList?.courses ?? []), ...(p.pathways?.flatMap((r) => r.courseList?.courses ?? []) ?? []),
    ]).map((c) => c.code));
    for (const code of ["IEEE802", "ISO9000", "AMM2022", "TISTR8263", "BNT162", "GET500"]) expect(codes.has(code), code).toBe(false);
  });

  it("uses individual medical-technology credits and its published GE alternatives", () => {
    const p = program("allied-health-195fd90acd83");
    expect(p.curriculumYear).toBe("2566");
    expect(p.requirementGroups?.find((g) => g.id === "mt-ge")?.requiredCredits).toBe(24);
    for (const [code, credits] of [["SC161", 1], ["MT150", 1], ["MT200", 2], ["MT236", 1], ["MT493", 8]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(credits);
    }
    expect(p.courseList?.courses.find((c) => c.code === "TU107")?.category).toBe("choice");
    expect(p.requirements.find((r) => r.id === "mt-ge-science-choice")?.requiredCourses).toBe(1);
  });

  it("keeps Radiological Technology alternatives conditional and restores shifted credits", () => {
    const p = program("allied-health-aa7c52098076");
    for (const [code, credits] of [["AH101", 3], ["AH102", 1], ["RTM320", 4], ["RTM390", 3], ["RTM481", 1]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(credits);
    }
    for (const code of ["AH101", "AH102", "SC111", "SC161", "RTM382", "RTM383"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.category).toBe("choice");
    }
    expect(p.requirements.find((r) => r.id === "rad-biology")?.requiredCourses).toBe(1);
  });

  it("preserves fractional Pharmacy course credits", () => {
    const p = program("pharmacy-0e098645e572");
    for (const [code, credits] of [["PM311", 2.5], ["PM313", 2.5], ["PM315", 1.5], ["PM322", 0.5], ["PM200", 0.5]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(credits);
    }
  });

  it.each(["law-18befcfbddba", "development-studies-fcda324e1137", "pbic-b25255f368ff"])("uses the Registrar's coded credit cells for %s", (id) => {
    const p = program(id);
    expect(p.curriculumYear).toBe("2566");
    expect(p.sourceDocument).toContain("Registrar-Audit-");
    expect(p.courseList?.courses.every((c) => c.credits !== null)).toBe(true);
  });

  it("distinguishes Chinese foreign-policy codes and preserves supplemental LAS101 provenance", () => {
    const p = program("pbic-b25255f368ff");
    expect(p.courseList?.courses.find((c) => c.code === "CHI365")?.nameEn).toBe("FOREIGN POLICY OF CHINA");
    expect(p.courseList?.courses.find((c) => c.code === "CHI366")?.nameEn).toBe("THAILAND-CHINA RELATIONS");
    expect(p.courseList?.courses.find((c) => c.code === "CHI492")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "LAS101")?.sourceDocument).toBe("Allied-Health/BSc-Medical-Technology-Current.pdf");
    expect(p.requirements.find((r) => r.id === "chi-ge-communication")?.requiredCourses).toBe(2);
  });

  it.each([
    "liberal-arts-977aa64a2d84", "liberal-arts-222fca763f79", "liberal-arts-421ed5f7b08c",
    "liberal-arts-6b72ecfbffe7", "liberal-arts-4c617d4ab779", "liberal-arts-526ab5c3c137",
    "liberal-arts-8ad7d1ab227d", "liberal-arts-81964240d9cf", "liberal-arts-69c9bff03f01",
    "liberal-arts-28fa620e3bc7",
  ])("uses the curriculum cover year for %s", (id) => {
    expect(program(id).curriculumYear).toBe("2566");
  });

  it("uses the actual Social Research catalog and its 18-code choice pool", () => {
    const p = program("sociology-031a436556ef");
    expect(p.courseList?.courses).toHaveLength(137);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(14);
    const choice = p.requirementGroups?.find((g) => g.id === "social-research-required-choice");
    expect(choice?.courseCodes).toHaveLength(18);
    expect(choice?.requiredCredits).toBe(18);
    expect(p.courseList?.courses.find((c) => c.code === "SO310")?.sourceDocument)
      .toBe("Sociology-and-Anthropology/BA-Soc-Res-2566-PLOs.pdf");
  });

  it("does not require both Economics courses in each published alternative pair", () => {
    const p = program("economics-29f0bed123fa");
    const result = calculateGraduationProgress([planned("MA211")], p);
    const requirement = result.requirements.find((r) => r.id === "econ-alternative-0");
    expect(requirement?.requiredCourses).toBe(1);
    expect(requirement?.status).toBe("completed");
    expect(p.courseList?.courses.find((c) => c.code === "MA216")?.category).toBe("choice");
  });

  it("keeps Law practice choices separate from its fixed compulsory core", () => {
    const p = program("law-847d8d25bfdf");
    expect(p.requirements.find((r) => r.id === "law-regular-fixed")?.courseCodes).toHaveLength(25);
    expect(p.requirements.find((r) => r.id === "law-regular-practice")?.requiredCourses).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "LA471")?.category).toBe("choice");
  });

  it("uses 136 Food Science credits and excludes the three forbidden courses", () => {
    const p = program("science-13e57637d6a3");
    expect(p.totalCredits).toBe(136);
    expect(p.courseList?.courses.find((c) => c.code === "FD497")?.credits).toBe(2);
    for (const code of ["FD216", "FD217", "FD218"]) {
      const result = calculateGraduationProgress([planned(code)], p, null, null, null, {}, null, {
        [courseGroupAssignmentKey(p.id, null, null, code)]: "food-tech-free-electives",
      });
      expect(result.completedCredits).toBe(0);
      expect(result.courseProgress[0].primaryGroupId).toBeNull();
    }
  });

  it("retains source credits above six and one-credit activities", () => {
    const p = program("allied-health-992087c7606e");
    expect(p.courseList?.courses.find((c) => c.code === "SN473")?.credits).toBe(9);
    expect(p.courseList?.courses.find((c) => c.code === "SN301")?.credits).toBe(1);
  });

  it("uses the current Mathematics tables and the actual practical-course credits", () => {
    const regular = program("science-52fb4edd143e");
    const special = program("science-b7117e9447fc");
    for (const p of [regular, special]) {
      expect(p.courseList?.courses.every((c) => (c.page ?? 0) <= 23)).toBe(true);
      expect(p.courseList?.courses.every((c) => c.credits !== null)).toBe(true);
    }
    expect(regular.courseList?.courses.find((c) => c.code === "MA396")?.credits).toBe(1);
    expect(special.courseList?.courses.find((c) => c.code === "MA392")?.nameEn)
      .toBe("Special Project for Science of Mathematics Learning Management 1");
    expect(special.courseList?.courses.find((c) => c.code === "MA393"))
      .toMatchObject({ credits: 1, category: "required" });
  });

  it("excludes BIR comparison-table rows and restores omitted International Finance options", () => {
    const bir = program("political-science-10d3efaad4f4");
    expect(bir.courseList?.courses.every((c) => (c.page ?? 0) <= 23)).toBe(true);
    expect(bir.courseList?.courses.some((c) => c.code === "EE210")).toBe(false);
    expect(bir.courseList?.courses.find((c) => c.code === "PI397"))
      .toMatchObject({ nameEn: "Public Choice in Global Affairs", credits: 3, page: 23 });
    const finance = program("business-9525c8bcfc03");
    expect(finance.courseList?.courses.filter((c) => !c.code?.startsWith("BA3")).every((c) => (c.page ?? 0) <= 27)).toBe(true);
    expect(finance.courseList?.courses.find((c) => c.code === "BA348")?.page).toBe(87);
    for (const code of ["FN421", "FN422", "FN423", "FN424", "FN399"]) {
      expect(finance.courseList?.courses.find((c) => c.code === code)?.credits).toBe(3);
    }
    expect(finance.courseList?.courses.some((c) => c.nameEn?.includes("has been taken"))).toBe(false);
  });

  it("uses individual Rangsit course credits and keeps Lampang major-dependent courses conditional", () => {
    const rangsit = program("interdisciplinary-93b27a548160");
    for (const code of ["TU101", "CI200", "SI211", "SI411", "SI231", "SI241", "SI441", "SI501", "SI365"]) {
      expect(rangsit.courseList?.courses.find((c) => c.code === code)?.credits).toBe(3);
    }
    expect(rangsit.courseList?.courses.find((c) => c.code === "SI505")?.credits).toBe(6);
    expect(rangsit.courseList?.courses.find((c) => c.code === "SI376")?.credits).toBe(1);
    const lampang = program("interdisciplinary-e58d85673e0a");
    for (const code of ["SI212", "SI221", "SI321"]) {
      expect(lampang.courseList?.courses.filter((c) => c.code === code)
        .every((c) => c.category === "choice")).toBe(true);
    }
  });

  it("recovers fractional and large credits from their actual table columns", () => {
    const accounting = program("business-a494962702dc");
    expect(accounting.courseList?.courses.find((c) => c.code === "BA341")?.credits).toBe(1.5);
    expect(accounting.courseList?.courses).toHaveLength(130);
    expect(accounting.courseList?.courses.find((c) => c.code === "AC312")?.nameEn).toBe("Intermediate Accounting 2");
    expect(accounting.courseList?.courses.some((c) => c.code === "LA336")).toBe(false);
    const englishAccounting = program("business-acc03835fb20");
    expect(englishAccounting.nameEn).toBe("B.Acc. International — Accounting");
    expect(englishAccounting.courseList?.sourceDocument).toBe(accounting.courseList?.sourceDocument);
    expect(englishAccounting.courseList?.courses).toHaveLength(130);
    expect(englishAccounting.requirementGroups).toEqual(accounting.requirementGroups);
    const progress = calculateGraduationProgress([planned("AC421"), planned("AC331")], accounting);
    expect(flatten(progress.courseGroups).find((g) => g.id === "bacc-seminar")?.completedCredits).toBe(3);
    expect(flatten(progress.courseGroups).find((g) => g.id === "bacc-minor")?.completedCredits).toBe(3);
    const chineseMedicine = CURRICULUM_PROGRAMS.find((p) =>
      p.courseList?.sourceDocument === "CICM/Traditional-Chinese-Medicine-2566-Curriculum.pdf");
    expect(chineseMedicine?.courseList?.courses.find((c) => c.code === "CMN553")?.credits).toBe(8);
  });

  it("restores Environmental Health foundation rows and its complete medical alternatives", () => {
    const p = program("public-health-16585c3bb6f1");
    for (const code of ["SC111", "SC112", "SC125", "SC131", "SC132", "EN381", "EN461", "EN493"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits, code).toBe(3);
    }
    expect(p.courseList?.courses.find((c) => c.code === "SC162")?.nameEn).toBe("Biology Laboratory 2");
    expect(p.courseList?.courses.find((c) => c.code === "MD012")?.credits).toBe(2);
    expect(p.courseList?.courses.find((c) => c.code === "MD022")?.category).toBe("choice");
    expect(p.courseList?.courses.find((c) => c.code === "EN482")?.nameTh).toContain("มลพิษอากาศ");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(144);
    const mixed = calculateGraduationProgress([planned("MD012", 2), planned("PB220", 2)], p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "env-medical")?.completedCredits).toBe(2);
    const complete = calculateGraduationProgress([planned("MD012", 2), planned("MD022", 2)], p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "env-medical")?.status).toBe("completed");
  });

  it.each([
    ["science-52fb4edd143e", "regular"], ["science-b7117e9447fc", "learning"],
  ])("enforces Mathematics'15 expressly prohibited degree-credit courses for %s", (id, key) => {
    const p = program(id);
    const forbidden = "MA111 MA112 MA113 MA131 MA209 MA214 MA216 MA217 MA218 MA219 MA251 AM101 AM102 AM151 SC142".split(" ");
    expect(p.nonCreditCourseCodes).toEqual(forbidden);
    const placements = Object.fromEntries(forbidden.map((code) => [code, `math-${key}-free`]));
    const result = calculateGraduationProgress(forbidden.map((code) => planned(code)), p, null, null, null, {}, null,
      assignmentsFor(p.id, placements));
    expect(result.completedCredits).toBe(0);
    expect(flatten(result.courseGroups).find((g) => g.id === `math-${key}-free`)?.completedCredits).toBe(0);
  });

  it.each([
    ["science-52fb4edd143e", "regular"], ["science-b7117e9447fc", "learning"],
  ])("retains Mathematics' specifically permitted MA207/MA208 free electives for %s", (id, key) => {
    const p = program(id);
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["MA207", "MA208"]), p, null, null, null, {}, null,
      assignmentsFor(p.id, { MA207: `math-${key}-free`, MA208: `math-${key}-free` }));
    expect(result.completedCredits).toBe(6);
    expect(flatten(result.courseGroups).find((g) => g.id === `math-${key}-free`)?.status).toBe("completed");
  });

  it("restores CNC336/CNC338 as Networks and Cybersecurity free electives", () => {
    const p = program("science-01a5598d73b8");
    for (const [code, name] of [["CNC336", "Cloud Security Management"], ["CNC338", "IoT and Wireless Networks Security"]]) {
      const row = p.courseList?.courses.find((c) => c.code === code);
      expect(row).toMatchObject({ credits: 3, category: "elective", page: 24, nameEn: name,
        sourceDocument: "Science-and-Technology/BSc-Computer-Networks-and-Cybersecurity-2568.pdf" });
    }
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["CNC336", "CNC338"]), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "cnc-free")?.status).toBe("completed");
    expect(result.completedCredits).toBe(6);
  });

  it("counts only one of the Networks curriculum's two calculus alternatives", () => {
    const p = program("science-01a5598d73b8");
    const result = calculateGraduationProgress(["MA211", "AM101", "ST216", "CNC201"].map((code) => planned(code)), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "cnc-math")?.completedCredits).toBe(9);
    expect(result.completedCredits).toBe(9);
    expect(result.requirements.find((r) => r.id === "cnc-calculus-choice")?.status).toBe("completed");
  });

  it("rejects100-level GE in Network free credits, including manual placement", () => {
    const p = program("science-01a5598d73b8");
    const codes = ["TU101", "EL105", "AS171"];
    const result = calculateGraduationProgress(codes.map((code) => planned(code)), p, null, null, null, {}, null,
      assignmentsFor(p.id, Object.fromEntries(codes.map((code) => [code, "cnc-free"]))));
    expect(flatten(result.courseGroups).find((g) => g.id === "cnc-free")?.completedCredits).toBe(0);
  });

  it("keeps approved outside free courses eligible for Networks and Cybersecurity", () => {
    const p = program("science-01a5598d73b8");
    const result = calculateGraduationProgress([planned("CS100")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { CS100: "cnc-free" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "cnc-free")?.completedCredits).toBe(3);
  });

  it.each(["public-health-4357bb635fb4", "public-health-9ee435e88909"])("restores the OHS main table's3-credit PB228 free elective for %s", (id) => {
    const p = program(id);
    expect(p.courseList?.courses.find((c) => c.code === "PB228")).toMatchObject({
      credits: 3, category: "elective", page: 17, nameEn: "One Health Core Competencies Development",
      sourceDocument: "Public-Health/BSc-Occupational-Health-Safety-2566-Full.pdf",
    });
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["PB228", "PB127"]), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "oc-free")?.completedCredits).toBe(6);
    expect(p.sourceNoteEn).toContain("different PB2282-credit definition");
  });

  it.each(["public-health-4357bb635fb4", "public-health-9ee435e88909"])("enforces OHS free-credit exclusions for %s", (id) => {
    const p = program(id);
    const codes = ["MA218", "SC111", "BT281", "MD012", "PB120", "SC123", "AS171", "TU101", "PB228"];
    const result = calculateGraduationProgress(codes.map((code) => planned(code)), p, null, null, null, {}, null,
      assignmentsFor(p.id, Object.fromEntries(codes.map((code) => [code, "oc-free"]))));
    expect(flatten(result.courseGroups).find((g) => g.id === "oc-free")?.completedCredits).toBe(3);
  });

  it("restores Political Science common outside-faculty courses and separate merged rows", () => {
    for (const id of ["political-science-5de206cd398f", "political-science-0e6dd93aec31", "political-science-c59123a7db69"]) {
      const p = program(id);
      for (const code of ["EC210", "EG221", "EL217", "EL231", "EL331", "PO300"]) {
        expect(p.courseList?.courses.find((c) => c.code === code)?.credits, `${id}: ${code}`).toBe(3);
        expect(p.courseList?.courses.find((c) => c.code === code)?.category).toBe("required");
      }
      expect(p.courseList?.courses.find((c) => c.code === "TU122")?.category).toBe("required");
      expect(p.courseList?.courses.find((c) => c.code === "TU100")?.category).toBe("choice");
      expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(129);
    }
    const politics = program("political-science-5de206cd398f");
    expect(politics.courseList?.courses.find((c) => c.code === "PO416")?.nameEn).toBe("Seminar on Problems in Political Philosophy");
    expect(politics.courseList?.courses.find((c) => c.code === "PO519")?.credits).toBe(3);
    const ir = program("political-science-c59123a7db69");
    expect(ir.courseList?.courses.find((c) => c.code === "PO495")?.nameEn).toBe("Seminar: ASEAN Community");
    expect(ir.courseList?.courses.find((c) => c.code === "PO496")?.nameEn).toBe("Seminer on World War Studies");
    expect(ir.courseList?.courses.find((c) => c.code === "PO576")?.category).toBe("choice");
  });

  it.each([
    ["political-science-5de206cd398f", "politics"],
    ["political-science-0e6dd93aec31", "public"],
    ["political-science-c59123a7db69", "international"],
  ])("retains Political Science's optional Urban Planning minor for %s", (id, ownField) => {
    const p = program(id);
    expect(p.focusOptions).toHaveLength(5);
    expect(p.focusOptions?.some((f) => f.id === `pol-minor-${ownField}`)).toBe(false);
    for (const code of ["UP243", "UP252", "UP358", "UP463", "UP466"]) {
      const row = p.courseList?.courses.find((c) => c.code === code);
      expect(row?.credits, code).toBe(3);
      expect(row?.category, code).toBe("choice");
      expect(row?.page, code).toBe(25);
      expect(row?.sourceDocument, code).toBe("Political-Science/BPolSci-Thai-2566.pdf");
    }
    expect(p.courseList?.courses.find((c) => c.code === "UP463")?.nameEn).toBe("Real Estate Development and Management");
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["UP243", "UP252", "UP358", "UP463", "UP466"]),
      p, null, null, null, {}, "pol-minor-urban-planning");
    expect(flatten(result.courseGroups).find((g) => g.id === "pol-minor")?.completedCredits).toBe(15);
    expect(result.requirements.find((r) => r.id === "pol-minor-urban-required")?.status).toBe("completed");
  });

  it("requires all five named Urban Planning courses when that minor is selected", () => {
    const p = program("political-science-5de206cd398f");
    const result = calculateGraduationProgress(["UP243", "UP252", "UP358", "UP463", "UP999"].map((c) => planned(c)),
      p, null, null, null, {}, "pol-minor-urban-planning");
    expect(flatten(result.courseGroups).find((g) => g.id === "pol-minor")?.completedCredits).toBe(12);
    expect(result.requirements.find((r) => r.id === "pol-minor-urban-required")?.status).not.toBe("completed");
  });

  it("keeps the Public Administration minor's fifth course as an alternative", () => {
    const p = program("political-science-5de206cd398f");
    const codes = ["PO242", "PO250", "PO251", "PO350", "PO360", "PO361"];
    expect(codes.every((code) => p.courseList?.courses.some((c) => c.code === code))).toBe(true);
    const result = calculateGraduationProgress(codes.map((c) => planned(c)), p, null, null, null, {}, "pol-minor-public");
    expect(flatten(result.courseGroups).find((g) => g.id === "pol-minor")?.completedCredits).toBe(15);
    expect(result.completedCredits).toBe(15);
    expect(result.requirements.find((r) => r.id === "pol-minor-public-choice")?.status).toBe("completed");
    const wrong = calculateGraduationProgress(["PO242", "PO250", "PO251", "PO360", "PO361"].map((c) => planned(c)),
      p, null, null, null, {}, "pol-minor-public");
    expect(result.requirements.find((r) => r.id === "pol-minor-public-fixed")?.status).toBe("completed");
    expect(wrong.requirements.find((r) => r.id === "pol-minor-public-fixed")?.status).not.toBe("completed");
  });

  it("keeps IR's own PO320 separate from the Politics minor's PO320/PO412 choice", () => {
    const p = program("political-science-c59123a7db69");
    const result = calculateGraduationProgress(["PO320", "PO221", "PO222", "PO312", "PO322", "PO412"].map((c) => planned(c)),
      p, null, null, null, {}, "pol-minor-politics");
    expect(flatten(result.courseGroups).find((g) => g.id === "pol-major-fixed")?.completedCredits).toBe(3);
    expect(flatten(result.courseGroups).find((g) => g.id === "pol-minor")?.completedCredits).toBe(15);
    expect(result.completedCredits).toBe(18);
  });

  it("uses the exact AS100 foreign-language exception in elective and free blocks", () => {
    const p = program("political-science-5de206cd398f");
    expect(p.courseList?.courses.find((c) => c.code === "AS171")?.sourceDocument)
      .toBe("Official-Web-Source-Pages/Registrar-Audit-10021602.html");
    const focus = "pol-general-electives";
    for (const group of ["pol-minor", "pol-free"]) {
      const placements = Object.fromEntries(["AS171", "AS125", "AS126", "FR171", "EL115", "TU100"].map((code) =>
        [courseGroupAssignmentKey(p.id, null, focus, code), group]));
      const result = calculateGraduationProgress(["AS171", "AS125", "AS126", "FR171", "EL115", "TU100"].map((c) => planned(c)),
        p, null, null, null, {}, focus, placements);
      expect(flatten(result.courseGroups).find((g) => g.id === group)?.completedCredits, group).toBe(3);
    }
  });

  it("permits TU200 as an elective/free option while barring it from an outside minor", () => {
    const p = program("political-science-5de206cd398f");
    for (const [focus, group, credits] of [
      ["pol-general-electives", "pol-minor", 3],
      ["pol-minor-approved-outside", "pol-minor", 0],
      ["pol-minor-approved-outside", "pol-free", 3],
    ] as const) {
      const result = calculateGraduationProgress([planned("TU200")], p, null, null, null, {}, focus,
        { [courseGroupAssignmentKey(p.id, null, focus, "TU200")]: group });
      expect(flatten(result.courseGroups).find((g) => g.id === group)?.completedCredits, `${focus}/${group}`).toBe(credits);
    }
    expect(p.sourceNoteEn).toContain("foundation-course status");
    expect(p.sourceNoteEn).toContain("SN sports courses (Thai prefix วฬ)");
  });

  it.each(["public-health-acde7991b9d4", "public-health-4357bb635fb4", "public-health-9ee435e88909"])("restores the full Public Health course table for %s", (id) => {
    const p = program(id);
    for (const code of ["SC111", "SC112", "PB326", "PB336"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits, code).toBe(3);
    }
    expect(p.courseList?.courses.find((c) => c.code === "PB391")?.credits).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "PB391")?.nameEn).toBe("Multidisciplinary Field Training for Public Health Development");
    expect(p.courseList?.courses.find((c) => c.code === "PB326")?.category).toBe("elective");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(p.totalCredits);
    if (id === "public-health-acde7991b9d4") {
      expect(p.courseList?.courses.find((c) => c.code === "HP493")?.credits).toBe(3);
      expect(p.courseList?.courses.find((c) => c.code === "SC136")?.credits).toBe(3);
    } else {
      expect(p.courseList?.courses.find((c) => c.code === "SC125")?.credits).toBe(3);
      expect(p.courseList?.courses.find((c) => c.code === "OC492")?.credits).toBe(3);
      expect(p.courseList?.courses.find((c) => c.code === "MD022")?.category).toBe("choice");
      const mixed = calculateGraduationProgress([planned("MD012", 2), planned("PB220", 2)], p);
      expect(flatten(mixed.courseGroups).find((g) => g.id === "oc-medical")?.completedCredits).toBe(2);
    }
  });

  it.each([
    ["business-76211b8033ef", "finance", 21, 18, 15],
    ["business-66068ae47474", "marketing", 36, 0, 18],
    ["business-e6d641b5ad2e", "mis", 33, 9, 12],
    ["business-ada67408ff9f", "operations", 30, 6, 18],
  ] as const)("uses the published single-major BBA split for %s", (id, key, fixed, electives, minor) => {
    const p = program(id);
    const prefix = `bba-thai-${key}`;
    expect(p.totalCredits).toBe(135);
    expect(p.useExplicitRequirementGroupsOnly).toBe(true);
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(135);
    expect(p.requirementGroups?.find((g) => g.id === `${prefix}-fixed`)?.requiredCredits).toBe(fixed);
    if (electives) expect(p.requirementGroups?.find((g) => g.id === `${prefix}-electives`)?.requiredCredits).toBe(electives);
    expect(p.requirementGroups?.find((g) => g.id === `${prefix}-minor`)?.requiredCredits).toBe(minor);
    expect(p.courseList?.courses.find((c) => c.code === "EL221")?.nameEn).toBe("Communicative Business English 1");
    expect(p.courseList?.courses.find((c) => c.code === "EL321")?.nameEn).toBe("Communicative Business English 2");
    const excluded = calculateGraduationProgress([planned("TU155"), planned("BA335")], p, null, null, null, {}, null, assignmentsFor(p.id, { TU155: `${prefix}-free`, BA335: `${prefix}-free` }));
    expect(flatten(excluded.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(0);
  });

  it("exposes all ten Thai BBA major/track choices including Real Estate", () => {
    const p = program("business-06b35a75eea2");
    expect(p.pathways).toHaveLength(10);
    expect(p.pathways.find((r) => r.id === "bba-thai-real-estate")?.totalCredits).toBe(135);
    const hr = p.pathways.find((r) => r.id === "bba-thai-hr")!;
    const er = p.pathways.find((r) => r.id === "bba-thai-entrepreneurship")!;
    expect(hr.courseList?.courses.find((c) => c.code === "HR314")?.category).toBe("required");
    expect(er.courseList?.courses.find((c) => c.code === "HR314")?.category).toBe("choice");
    expect(er.courseList?.courses.find((c) => c.code === "ER412")?.category).toBe("required");
    expect(hr.courseList?.courses.find((c) => c.code === "ER412")?.category).toBe("choice");
    expect(hr.courseList).not.toBe(er.courseList);
    const realEstate = calculateGraduationProgress([planned("RB411")], p, null, null, "bba-thai-real-estate");
    expect(flatten(realEstate.courseGroups).find((g) => g.id === "bba-thai-real-estate-fixed")?.completedCredits).toBe(3);
    for (const route of p.pathways) {
      expect(route.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0), route.id).toBe(135);
    }
  });

  it("enforces business free-elective prefix exclusions and approved outside options", () => {
    const finance = program("business-76211b8033ef");
    const result = calculateGraduationProgress([planned("FN999")], finance, null, null, null, {}, null, assignmentsFor(finance.id, { FN999: "bba-thai-finance-free" }));
    expect(result.completedCredits).toBe(0);
    expect(flatten(result.courseGroups).find((g) => g.id === "bba-thai-finance-free")?.completedCredits).toBe(0);
    const marketing = program("business-66068ae47474");
    const outside = calculateGraduationProgress([planned("FR234")], marketing, null, null, null, {}, null, assignmentsFor(marketing.id, { FR234: "bba-thai-marketing-minor" }));
    expect(flatten(outside.courseGroups).find((g) => g.id === "bba-thai-marketing-minor")?.completedCredits).toBe(3);
    const unapproved = calculateGraduationProgress([planned("FR234")], finance, null, null, null, {}, null, assignmentsFor(finance.id, { FR234: "bba-thai-finance-minor" }));
    expect(flatten(unapproved.courseGroups).find((g) => g.id === "bba-thai-finance-minor")?.completedCredits).toBe(0);
  });

  it("uses the full International Economics catalog and keeps alternatives conditional", () => {
    const p = program("economics-2d0c081b86cc");
    expect(p.courseList?.sourceDocument).toContain("Curriculum-2023-Full.html");
    expect(p.courseList?.courses).toHaveLength(147);
    expect(p.courseList?.courses.every((c) => c.credits !== null && !c.nameEn?.includes("Category:"))).toBe(true);
    for (const code of ["EE362", "EE365"]) expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(6);
    for (const code of ["EE311", "EE312"]) expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(4);
    expect(p.courseList?.courses.find((c) => c.code === "MK312")?.nameEn).toBe("Strategic Brand Management");
    expect(p.courseList?.courses.some((c) => ["EE210", "EE213", "EE214"].includes(c.code ?? ""))).toBe(false);
    expect(p.courseList?.courses.find((c) => c.code === "FN311")?.category).not.toBe("required");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(131);
    const progress = calculateGraduationProgress(["MA211", "MA216", "ST211", "ST216", "EE320", "EE421", "EE325", "EE425"].map((c) => planned(c)), p);
    expect(progress.completedCredits).toBe(12);
    expect(p.focusOptions?.map((f) => f.id)).toEqual(["be-minor-finance", "be-minor-marketing"]);
  });

  it("uses the full 2566 Social Policy catalog and its two integration routes", () => {
    const p = program("social-administration-0724562a4b23");
    expect(p.curriculumYear).toBe(2566);
    expect(p.totalCredits).toBe(132);
    expect(p.courseList?.sourceDocument).toContain("International-2566-Full.pdf");
    expect(p.courseList?.courses).toHaveLength(45);
    expect(p.courseList?.courses.find((c) => c.code === "SPD112")?.nameEn).toBe("Academic Writing II");
    expect(p.courseList?.courses.find((c) => c.code === "SPD310")?.nameEn).toBe("Development and Welfare Programmes Management");
    expect(p.courseList?.courses.find((c) => c.code === "SPD452")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "SPD451")?.category).toBe("choice");
    expect(p.sourceNoteEn).toContain("IPI201/SPD201");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(132);
    const route = (codes: string[]) => calculateGraduationProgress(codes.map((c) => planned(c, c === "SPD452" ? 6 : 3)), p);
    const research = route(["SPD309", "SPD450", "SPD451", "SPD440", "SPD441", "SPD442", "SPD443"]);
    expect(flatten(research.courseGroups).find((g) => g.id === "spd-route")?.status).toBe("missing");
    const community = route(["SPD309", "SPD450", "SPD452", "SPD440", "SPD441", "SPD442", "SPD443"]);
    expect(flatten(community.courseGroups).find((g) => g.id === "spd-route")?.status).toBe("completed");
    const onlyElectives = route(["SPD309", "SPD450", "SPD440", "SPD441", "SPD442", "SPD443", "SPD444", "SPD445"]);
    expect(onlyElectives.requirements.find((r) => r.id === "spd-route-completion")?.status).toBe("missing");
    const selected = calculateGraduationProgress([], p, null, null, null, {}, "spd-route-community");
    expect(flatten(selected.courseGroups).find((g) => g.id === "spd-route-community-integration")?.requiredCredits).toBe(12);
    expect(flatten(selected.courseGroups).find((g) => g.id === "spd-route-community-electives")?.requiredCredits).toBe(12);
  });

  it("uses the 134-credit UDDI2562 Registrar table and required zero-credit field course", () => {
    const p = program("architecture-cb070477c8b4");
    expect(p.curriculumYear).toBe(2562);
    expect(p.totalCredits).toBe(134);
    expect(p.courseList?.sourceDocument).toContain("Registrar-UDDI-2562.html");
    expect(p.courseList?.courses).toHaveLength(47);
    expect(p.courseList?.courses.find((c) => c.code === "UD225")?.credits).toBe(0);
    expect(p.courseList?.courses.find((c) => c.code === "UD328")?.credits).toBe(2);
    expect(p.courseList?.courses.find((c) => c.code === "UD429")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "UD251")?.category).toBe("elective");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(134);
    const science = calculateGraduationProgress([planned("AP162"), planned("TU155")], p);
    expect(flatten(science.courseGroups).find((g) => g.id === "uddi-ge-choice")?.completedCredits).toBe(3);
    const noFieldTrip = calculateGraduationProgress(["UD221", "UD222", "UD223", "UD224", "UD326", "UD327", "UD328", "UD429"].map((c) => planned(c)), p);
    expect(noFieldTrip.requirements.find((r) => r.id === "uddi-studio-required")?.status).toBe("missing");
    const excluded = calculateGraduationProgress([planned("TU050"), planned("TU155")], p, null, null, null, {}, null, assignmentsFor(p.id, { TU050: "uddi-free", TU155: "uddi-free" }));
    expect(flatten(excluded.courseGroups).find((g) => g.id === "uddi-free")?.completedCredits).toBe(0);
  });

  it("uses the Thai Social Policy declared126 and preserves its unresolved source fields", () => {
    const p = program("social-administration-4ae02477ff20");
    expect(p.totalCredits).toBe(126);
    expect(p.courseList?.courses).toHaveLength(37);
    expect(p.courseList?.courses.find((c) => c.code === "PSD402")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "PSD402")?.category).toBe("required");
    expect(p.courseList?.courses.find((c) => c.code === "PSD400")?.category).toBe("choice");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(126);
    expect(p.sourceNoteEn).toContain("=15 rather than12");
    expect(p.sourceNoteEn).toContain("no coded course list");
    const alternatives = calculateGraduationProgress([planned("PSD400", 6), planned("PSD401", 6)], p);
    expect(flatten(alternatives.courseGroups).find((g) => g.id === "psd-practice")?.completedCredits).toBe(6);
    expect(alternatives.requirements.find((r) => r.id === "psd-practice-required")?.status).toBe("missing");
  });

  it("uses the complete2566 Interior Architecture table and its138/144 routes", () => {
    const p = program("architecture-e1a671b8b1c2");
    expect(p.courseList?.courses).toHaveLength(59);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(35);
    expect(p.courseList?.courses.find((c) => c.code === "IA352")?.credits).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "IA352")?.nameEn).toBe("Internship in Interior Architecture");
    expect(p.courseList?.courses.find((c) => c.code === "IA353")?.credits).toBe(2);
    expect(p.courseList?.courses.find((c) => c.code === "IA351")?.category).toBe("elective");
    expect(p.courseList?.courses.find((c) => c.code === "AR351")?.nameEn).toBe("Digital Technologies in Architectural Design and Construction Process");
    expect(p.pathways?.map((r) => r.totalCredits)).toEqual([138, 144]);
    const mixed = ["AR272", "AR273", "IA355", "LN241", "IA351"].map((c) => planned(c));
    const elective = calculateGraduationProgress(mixed, p, null, null, "elective-route");
    expect(elective.totalCredits).toBe(138);
    expect(flatten(elective.courseGroups).find((g) => g.id === "ia-optional")?.status).toBe("completed");
    const minor = calculateGraduationProgress(mixed, p, null, null, "minor-route");
    expect(minor.totalCredits).toBe(144);
    expect(flatten(minor.courseGroups).find((g) => g.id === "ia-optional")?.completedCredits).toBe(9);
    expect(flatten(minor.courseGroups).find((g) => g.id === "ia-optional")?.status).toBe("missing");
    const excluded = calculateGraduationProgress([planned("AP166")], p, null, null, null, {}, null, assignmentsFor(p.id, { AP166: "ia-free" }));
    expect(flatten(excluded.courseGroups).find((g) => g.id === "ia-free")?.completedCredits).toBe(0);
  });

  it("uses the Pharmacy table and keeps the two professional tracks separate", () => {
    const p = program("pharmacy-0e098645e572");
    expect(p.courseList?.courses).toHaveLength(159);
    expect(p.totalCredits).toBe(225);
    expect(p.courseList?.courses.find((c) => c.code === "PM313")?.credits).toBe(2.5);
    expect(p.courseList?.courses.find((c) => c.code === "PM322")?.credits).toBe(0.5);
    expect(p.courseList?.courses.find((c) => c.code === "PM431")?.category).toBe("required");
    expect(p.courseList?.courses.find((c) => c.code === "PM334")?.nameEn).toBe("Pharmaceutical analysis 2");
    expect(p.courseList?.courses.find((c) => c.code === "PMC614")?.category).toBe("elective");
    expect(p.courseList?.courses.find((c) => c.code === "PMS616")?.nameEn).toContain("assurance 4");
    expect(p.courseList?.courses.some((c) => ["PM217", "PM218", "PM237", "PM238"].includes(c.code ?? ""))).toBe(false);
    expect(p.pathways?.map((r) => r.id)).toEqual(["pharmaceutical-care", "industrial-pharmacy"]);
    for (const route of p.pathways ?? []) {
      expect(route.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(225);
    }
    const care = calculateGraduationProgress(["PMC610", "PMC611", "PMC612", "PMC613"].map((c) => planned(c, 4)), p, null, null, "pharmaceutical-care");
    expect(flatten(care.courseGroups).find((g) => g.id === "pharm-pharmaceutical-care-fixed-clerkships")?.status).toBe("completed");
    const industry = calculateGraduationProgress([planned("PMC610", 4), planned("PMS610", 4)], p, null, null, "industrial-pharmacy");
    expect(flatten(industry.courseGroups).find((g) => g.id === "pharm-industrial-pharmacy-fixed-clerkships")?.completedCredits).toBe(4);
    expect(industry.requirements.find((r) => r.id === "pharm-industrial-pharmacy-fixed-clerkships-required")?.status).toBe("missing");
    const remedial = calculateGraduationProgress([planned("TU050")], p);
    expect(remedial.completedCredits).toBe(0);
  });

  it("uses all77 TCM table courses and the specified three-of-five free electives", () => {
    const p = program("cicm-71b3fcead12b");
    expect(p.totalCredits).toBe(244);
    expect(p.courseList?.courses).toHaveLength(77);
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(72);
    expect(p.courseList?.courses.every((c) => c.page >= 9 && c.page <= 12)).toBe(true);
    for (const [code, credits] of [["CMN021", 3], ["CMN247", 4], ["CMN353", 4], ["CMN453", 3], ["CMN555", 4], ["CMN671", 15], ["CMN672", 15]] as const) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits, code).toBe(credits);
    }
    expect(p.courseList?.courses.find((c) => c.code === "CMO481")?.nameEn).toBe("Emergency detection and prehospital management");
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(244);
    expect(p.sourceNoteEn).toContain("HSK4 before year3 and HSK5 before year6");
    const result = calculateGraduationProgress(["CMO481", "CMN481", "CMN482"].map((c) => planned(c, 2)), p);
    expect(result.requirements.find((r) => r.id === "tcm-free-choice")?.status).toBe("completed");
    expect(flatten(result.courseGroups).find((g) => g.id === "tcm-free")?.completedCredits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "CMN581")?.category).toBe("elective");
  });

  it("retains the GSSE source conflict without inventing a GS412 credit value", () => {
    const p = program("global-studies-995257f431b9");
    expect(p.totalCredits).toBe(129);
    expect(p.courseList?.courses.find((c) => c.code === "GS412")?.credits).toBeNull();
    for (const code of ["EL105", "GS103", "GS300", "GS303", "GS332", "GS350"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)?.credits).toBe(3);
    }
    expect(p.courseList?.courses.find((c) => c.code === "GS550")?.nameEn).toContain("Sustainability 1");
    expect(p.sourceNoteEn).toContain("3 credits in the booklet and 6");
    const progress = calculateGraduationProgress(["GS320", "GS321", "GS330", "GS331"].map((c) => planned(c)), p);
    expect(flatten(progress.courseGroups).find((g) => g.id === "gsse-minor")?.completedCredits).toBe(6);
  });

  it("uses SIIT course definitions to resolve shared-course credit conflicts", () => {
    const p = program("siit-0e08648eed5a");
    for (const [code, credits] of [["MES300", 3], ["SCS241", 3], ["EES204", 1], ["MES231", 3]] as const) {
      const values = p.courseList?.courses.filter((c) => c.code === code).map((c) => c.credits);
      expect(values?.length).toBeGreaterThan(0);
      expect(new Set(values)).toEqual(new Set([credits]));
    }
    expect(CURRICULUM_PROGRAMS.filter((item) => item.facultyId === "siit")
      .every((item) => item.curriculumYear === "2566" && item.sourceNoteEn?.includes("2026 SIIT catalog"))).toBe(true);
  });

  it("keeps THE301 elective and excludes faculty-barred GE and comparison identifiers", () => {
    const p = program("fine-arts-dcd7ee987ff5");
    expect(p.courseList?.courses.find((c) => c.code === "THE301")?.category).toBe("elective");
    expect(p.courseList?.courses.some((c) => c.code === "WMD1002")).toBe(false);
    expect(p.courseList?.courses).toHaveLength(292);
    expect(p.requirementGroups?.filter((g) => !g.parentId).reduce((n, g) => n + (g.requiredCredits ?? 0), 0)).toBe(120);
  });

  it("does not make every language minor compulsory for Thai Studies", () => {
    const p = program("pbic-318f75fcdaa2");
    expect(p.courseList?.courses.filter((c) => c.category === "required")).toHaveLength(21);
    expect(p.courseList?.courses.find((c) => c.code === "THS404")?.credits).toBe(6);
    expect(p.sourceNoteEn).toContain("brochure prints THS404 as3credits");
    expect(p.courseList?.courses.find((c) => c.code === "GBP307")).toMatchObject({ credits: 3, category: "elective" });
    const research = calculateGraduationProgress([planned("THS404", 6)], p);
    expect(flatten(research.courseGroups).find((g) => g.id === "ths-internship")?.status).toBe("completed");
    expect(research.completedCredits).toBe(6);
    const alternatives = calculateGraduationProgress(["THS403", "THS404"].map((c) => planned(c, 6)), p);
    expect(alternatives.completedCredits).toBe(6);
    const ge = calculateGraduationProgress(["TU106", "LAS101", "EL105", "TU108", "EL295"].map((c) => planned(c)), p);
    expect(flatten(ge.courseGroups).find((g) => g.id === "ths-ge")?.completedCredits).toBe(9);
    expect(ge.completedCredits).toBe(9);
  });

  it("does not combine BMCI courses from different language sequences", () => {
    const p = program("innovation-39d937f94575");
    const pool = p.requirementGroups?.find((g) => g.id === "bmci-language");
    expect(pool?.exclusiveCourseGroups).toHaveLength(8);
    const first = pool!.exclusiveCourseGroups![0].courseCodes;
    const second = pool!.exclusiveCourseGroups![1].courseCodes;
    const result = calculateGraduationProgress([planned(first[0]), planned(first[1]), planned(second[0])], p);
    expect(flatten(result.courseGroups).find((g) => g.id === "bmci-language")?.completedCredits).toBe(6);
    expect(result.completedCredits).toBe(6);
    const complete = calculateGraduationProgress(first.map((c) => planned(c)), p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "bmci-language")?.status).toBe("completed");
  });

  it("does not combine dX marketing and creative-media tracks", () => {
    const p = program("innovation-2eac5abf179c");
    const result = calculateGraduationProgress(["DX465", "DX466", "DX467", "DX475", "DX476"].map((c) => planned(c)), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "dx-electives")?.completedCredits).toBe(9);
    expect(result.completedCredits).toBe(9);
    expect(p.focusOptions).toHaveLength(2);
  });

  it("removes Finance note references and restores shared Thai BBA elective titles", () => {
    for (const id of ["business-76211b8033ef", "business-06b35a75eea2"]) {
      const p = program(id);
      expect(p.courseList?.courses.some((c) => ["AC318", "AC413", "LA336", "EC426"].includes(c.code ?? ""))).toBe(false);
      expect(p.courseList?.courses.every((c) => c.credits !== null)).toBe(true);
      expect(p.courseList?.courses.find((c) => c.code === "BA341")?.nameEn).toBe("Special Topics in Business Administration 3");
      expect(p.courseList?.courses.find((c) => c.code === "BA341")?.credits).toBe(1.5);
      expect(p.courseList?.courses.find((c) => c.code === "BA348")?.nameEn).toBe("Start-up 2");
      expect(p.courseList?.courses.find((c) => c.code === "BA348")?.category).toBe("elective");
    }
  });

  it("does not make every BBA major compulsory in the combined entry", () => {
    for (const id of ["business-06b35a75eea2", "business-f78c3d202bbe"]) {
      const p = program(id);
      expect(p.courseList?.courses.find((c) => c.code === "MK311")?.category).not.toBe("required");
      expect(p.courseList?.courses.find((c) => c.code === "FN311")?.category).not.toBe("required");
      expect(p.sourceNoteEn).toContain("specific major");
    }
  });

  it("keeps Community Health free-elective options out of the compulsory list", () => {
    const p = program("public-health-797fe519c265");
    expect(p.courseList?.courses.find((c) => c.code === "PB126")?.category).toBe("elective");
    expect(p.courseList?.courses.find((c) => c.code === "SC123")?.category).toBe("required");
  });

  it("uses the new Networks/Cybersecurity 126-credit structure and complete project routes", () => {
    const p = program("science-01a5598d73b8");
    expect(p.totalCredits).toBe(126);
    expect(p.requirementGroups?.find((g) => g.id === "cnc-ge")?.requiredCredits).toBe(24);
    const result = calculateGraduationProgress([planned("CNC303", 2), planned("CNC404", 4)], p);
    expect(flatten(result.courseGroups).find((g) => g.id === "cnc-route")?.completedCredits).toBe(4);
    expect(result.completedCredits).toBe(4);
  });

  it("uses one Rangsit Interdisciplinary major and the source internship credits", () => {
    const p = program("interdisciplinary-93b27a548160");
    expect(p.focusOptions).toHaveLength(3);
    expect(p.courseList?.courses.find((c) => c.code === "CIS112")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "SI500")?.credits).toBe(6);
    expect(p.courseList?.courses.find((c) => c.code === "SI504")?.credits).toBe(9);
    expect(p.courseList?.courses.find((c) => c.code === "SI231")?.category).toBe("choice");
    const mixed = calculateGraduationProgress([planned("SI504", 9), planned("SI500", 6)], p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "cis-minor-route")?.completedCredits).toBe(9);
    const complete = calculateGraduationProgress([planned("SI504", 9), planned("SI505", 6)], p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "cis-minor-route")?.status).toBe("completed");
  });

  it("requires the Automotive route's fixed courses even when enough electives are planned", () => {
    const p = program("engineering-e1f457ebfe06");
    const pool = p.requirementGroups?.find((g) => g.id === "auto-route");
    const electives = pool!.exclusiveCourseGroups![0].courseCodes.filter((c) => !["VTE480", "VTE481"].includes(c));
    const result = calculateGraduationProgress(electives.slice(0, 3).map((c) => planned(c)), p);
    expect(result.requirements.find((r) => r.id === "auto-route-required")?.status).toBe("missing");
  });
});

describe("Cross-check of modeled course eligibility and displayed catalogs", () => {
  const artsIds = [
    "liberal-arts-8e37fb1c42a4", "liberal-arts-b42aa900c0fd", "liberal-arts-6a70bc7c6bed",
    "liberal-arts-4c0d36eacc5d", "liberal-arts-ec60440f1cca", "liberal-arts-8f64c8307690",
    "liberal-arts-90540509ff0b", "liberal-arts-f13020534c8d", "liberal-arts-a4291acb15dc",
    "liberal-arts-9604ae2ce2f5", "liberal-arts-43cc85713261",
  ];
  it.each(artsIds)("retains approved shared GE language rows across major headings in %s", (id) => {
    const p = program(id);
    const names = { FR171: "French 1", FR172: "French 2", SP171: "Spanish 1", SP172: "Spanish 2",
      RS171: "Russian 1", RS172: "Russian 2", GR111: "German 1", GR112: "German 2" };
    for (const [code, nameEn] of Object.entries(names)) {
      const row = p.courseList?.courses.find((c) => c.code === code);
      expect(row, `${id}/${code}`).toMatchObject({ code, nameEn, credits: 3,
        sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf" });
    }
  });

  it("keeps shared GE options conditional outside the source major", () => {
    const p = program(artsIds[0]);
    expect(p.courseList?.courses.find((c) => c.code === "FR171")?.category).toBe("choice");
    const result = calculateGraduationProgress([planned("FR171")], p);
    expect(result.courseProgress[0].primaryGroupId).toBe("arts-library-ge");
    expect(result.completedCredits).toBe(3);
  });

  it("shows approved outside-major Thai BBA options in the MIS catalog without making them compulsory", () => {
    const p = program("business-e6d641b5ad2e");
    for (const code of ["AC311", "MK311", "ER211"]) {
      expect(p.courseList?.courses.find((c) => c.code === code), code).toMatchObject({
        category: "choice", credits: 3, sourceDocument: "Thammasat-Business-School/BBA-Thai-2566.pdf",
      });
    }
    expect(p.courseList?.courses.some((c) => c.code === "BA335")).toBe(false);
    expect(p.courseList?.courses.some((c) => c.code === "BA291")).toBe(false);
  });

  it("retains shared minor and outside-major options in explicit Thai BBA route catalogs", () => {
    const p = CURRICULUM_PROGRAMS.find((p) => p.sourceDocument === "Thammasat-Business-School/BBA-Thai-2566.pdf" && p.pathways.length > 1)!;
    expect(p).toBeDefined();
    for (const path of p.pathways) {
      expect(path.courseList?.courses.some((c) => c.code === "AC311"), path.id).toBe(true);
      expect(path.courseList?.courses.some((c) => c.code === "BA335"), path.id).toBe(false);
    }
  });

  it("shows Chemical Engineering's published CHE586 elective in the catalog and its relevant routes", () => {
    const p = program("engineering-e3e243fa0933");
    expect(p.courseList?.courses.find((c) => c.code === "CHE586")).toMatchObject({
      nameEn: "Research paper writing", credits: 3, page: 19,
      sourceDocument: "Engineering/BEng-Chemical-Engineering-2566-Faculty.pdf",
    });
    for (const route of ["eng-chemical-research", "eng-chemical-internship"]) {
      const result = calculateGraduationProgress([planned("CHE586")], p, null, null, route);
      expect(result.courseProgress[0].primaryGroupId).toBe("eng-chemical-route-options");
      expect(result.completedCredits).toBe(3);
      expect(p.pathways.find((path) => path.id === route)?.courseList?.courses.some((c) => c.code === "CHE586")).toBe(true);
    }
  });
});

describe("Regular2566 Law specialization and elective source review", () => {
  const ids = ["law-847d8d25bfdf", "law-93b780c4a1fb"];
  const fields = [
    { id: "civil", fixed: ["LA403"], options: 14, choiceCredits: 15 },
    { id: "criminal", fixed: ["LA318"], options: 14, choiceCredits: 15 },
    { id: "commercial", fixed: ["LA234", "LA331", "LA347"], options: 24, choiceCredits: 9 },
    { id: "public", fixed: ["LA426"], options: 11, choiceCredits: 15 },
    { id: "international", fixed: ["LA490"], options: 20, choiceCredits: 15 },
    { id: "sustainable-development", fixed: ["LA369"], options: 18, choiceCredits: 15 },
  ];

  it.each(ids)("preserves the regular degree and offers six specializations plus no specialization in %s", (id) => {
    const p = program(id);
    expect(p.totalCredits).toBe(128);
    expect(p.curriculumYear).toBe("2566");
    expect(p.courseList?.courses).toHaveLength(365);
    expect(p.focusOptions?.map((f) => f.id)).toEqual(["law-no-specialization", ...fields.map((f) => `law-${f.id}-specialization`)]);
    expect(p.requirementGroups?.find((g) => g.id === "law-regular-general")?.courseCodes).toHaveLength(191);
    expect(p.requirementGroups?.find((g) => g.id === "law-regular-electives")?.courseCodes).toHaveLength(146);
    expect(p.courseList?.courses.find((c) => c.code === "LA383")?.category).toBe("elective");
    expect(p.courseList?.courses.find((c) => c.code === "LA403")?.category).toBe("elective");
    expect(p.sourceNoteEn).toContain("Graduate-entry92 is a different structure");
  });

  for (const id of ids) {
    it.each(fields)(`requires the complete $id specialization in ${id}`, (field) => {
      const p = program(id);
      const focusId = `law-${field.id}-specialization`;
      const focus = p.focusOptions?.find((f) => f.id === focusId);
      const fixed = focus?.requirementGroups?.find((g) => g.id === `law-${field.id}-fixed`);
      const choices = focus?.requirementGroups?.find((g) => g.id === `law-${field.id}-choices`);
      expect(fixed?.courseCodes).toEqual(field.fixed);
      expect(fixed?.requiredCredits).toBe(field.fixed.length * 3);
      expect(choices?.courseCodes).toHaveLength(field.options);
      expect(choices?.requiredCredits).toBe(field.choiceCredits);
      expect(choices?.requiredCourses).toBe(field.choiceCredits / 3);
      const selection = choices!.courseCodes!.slice(0, field.choiceCredits / 3);
      const incomplete = calculateGraduationProgress(plannedFromCatalog(p, selection), p, null, null, null, {}, focusId);
      expect(incomplete.requirements.find((r) => r.id === `law-${field.id}-fixed`)?.status).toBe("missing");
      const complete = calculateGraduationProgress(plannedFromCatalog(p, [...field.fixed, ...selection]), p, null, null, null, {}, focusId);
      expect(complete.requirements.find((r) => r.id === `law-${field.id}-fixed`)?.status).toBe("completed");
      expect(complete.requirements.find((r) => r.id === `law-${field.id}-choices`)?.status).toBe("completed");
      expect(flatten(complete.courseGroups).find((g) => g.id === "law-regular-electives")?.completedCredits).toBe(18);
      expect(complete.totalCredits).toBe(128);
    });
  }

  it("restores the final Law table page and uses the exact-program Registrar for the two malformed English codes", () => {
    const p = program(ids[0]);
    for (const code of ["LA374", "LA375", "LA376", "LA385", "LA459", "LA464", "LA465", "LA466", "LA467", "LA477", "LA483", "LA484"]) {
      expect(p.courseList?.courses.find((c) => c.code === code), code).toMatchObject({ credits: 3, category: "elective", page: 27, sourceDocument: "Law/LLB-Regular-2566.pdf" });
    }
    expect(p.courseList?.courses.find((c) => c.code === "LA385")?.nameEn).toBe("Agrarian Law");
    for (const [code, nameEn] of [["LA383", "ENVIRONMENTAL LAW AND CLIMATE CHANGE"], ["LA392", "LAW RELATING TO ASEAN INTEGRATION"]]) {
      expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({
        nameEn, credits: 3, sourceDocument: "Official-Web-Source-Pages/Registrar-Audit-10021610.html",
      });
    }
    expect(p.courseList?.courses.find((c) => c.code === "LA378")?.sourceDocument).toBe("Official-Web-Source-Pages/Registrar-Audit-10021610.html");
  });

  it("allows the broader published legal pool without expanding a selected specialization", () => {
    const p = program(ids[0]);
    const broad = calculateGraduationProgress([planned("LA378")], p, null, null, null, {}, "law-no-specialization");
    expect(broad.courseProgress[0].primaryGroupId).toBe("law-regular-electives");
    const focusId = "law-civil-specialization";
    const selected = calculateGraduationProgress([planned("LA378")], p, null, null, null, {}, focusId,
      { [courseGroupAssignmentKey(p.id, null, focusId, "LA378")]: "law-civil-choices" });
    expect(selected.courseProgress[0].primaryGroupId).toBeNull();
    expect(selected.completedCredits).toBe(0);
  });

  it("requires the published wellbeing course and prevents unlisted English courses from satisfying Law GE", () => {
    const p = program(ids[0]);
    const oneCategory = calculateGraduationProgress([planned("LA150", 30)], p);
    expect(oneCategory.requirements.find((r) => r.id === "law-regular-ge-wellbeing")?.status).toBe("missing");
    const wellbeing = p.requirements.find((r) => r.id === "law-regular-ge-wellbeing")!;
    const complete = calculateGraduationProgress([planned(wellbeing.courseCodes![0])], p);
    expect(complete.requirements.find((r) => r.id === wellbeing.id)?.status).toBe("completed");
    const invalid = calculateGraduationProgress([planned("EL399")], p, null, null, null, {}, null,
      assignmentsFor(p.id, { EL399: "law-regular-general" }));
    expect(invalid.courseProgress[0].primaryGroupId).toBeNull();
    expect(invalid.completedCredits).toBe(0);
    expect(p.courseList?.courses.find((c) => c.code === "TU122")).toMatchObject({
      category: "choice", credits: 3, sourceDocument: "Official-Web-Source-Pages/Registrar-Audit-10021610.html",
    });
    expect(calculateGraduationProgress([planned("TU122")], p).courseProgress[0].primaryGroupId).toBe("law-regular-general");
  });

  it("counts one practice option in the Law core while permitting separate free-elective placement", () => {
    const p = program(ids[0]);
    const courses = [{ ...planned("LA471"), progressStatus: "planned" as const }, planned("LA470"), planned("LA472")];
    const core = calculateGraduationProgress(courses, p);
    expect(core.completedCredits).toBe(3);
    expect(core.plannedCredits).toBe(0);
    expect(core.requirements.find((r) => r.id === "law-regular-practice")?.status).toBe("completed");
    const separate = calculateGraduationProgress(courses, p, null, null, null, {}, null,
      assignmentsFor(p.id, { LA472: "law-regular-free" }));
    expect(separate.completedCredits).toBe(6);
    expect(flatten(separate.courseGroups).find((g) => g.id === "law-regular-core")?.completedCredits).toBe(3);
    expect(flatten(separate.courseGroups).find((g) => g.id === "law-regular-free")?.completedCredits).toBe(3);
  });
});

describe("Sociology distribution forms for entrants 66–69", () => {
  const cohorts = [
    ["sociology-454c741b4a3d", "soc-anth"],
    ["sociology-031a436556ef", "social-research"],
  ] as const;

  function placementsFor(id: string, pathway: string | null, focus: string | null, placements: Record<string, string>) {
    return Object.fromEntries(Object.entries(placements).map(([code, groupId]) =>
      [courseGroupAssignmentKey(id, pathway, focus, code), groupId],
    ));
  }

  it.each(cohorts)("keeps the two entrant cohorts and makes EL105 compulsory only for 68–69 in %s", (id, prefix) => {
    const p = program(id);
    expect(p.pathways?.map((path) => path.id)).toEqual([`${prefix}-cohort-66-67`, `${prefix}-cohort-68-69`]);
    expect(p.pathways?.map((path) => path.totalCredits)).toEqual([129, 129]);
    for (const cohort of ["66-67", "68-69"]) {
      const progress = calculateGraduationProgress([], p, null, null, `${prefix}-cohort-${cohort}`);
      const el105 = progress.requirements.find((r) => r.id === `${prefix}-ge-el105`);
      if (cohort === "68-69") expect(el105?.status).toBe("missing");
      else expect(el105).toBeUndefined();
    }
    const progress = calculateGraduationProgress([planned("EL105")], p, null, null, `${prefix}-cohort-68-69`);
    expect(progress.requirements.find((r) => r.id === `${prefix}-ge-el105`)?.status).toBe("completed");
    expect(p.requirements.find((r) => r.id === `${prefix}-ge-el105`)).toBeUndefined();
  });

  it.each(cohorts)("requires all five GE categories in %s", (id, prefix) => {
    const p = program(id);
    const progress = calculateGraduationProgress([planned("TU101", 30)], p);
    const categories = progress.requirements.filter((r) => r.id.startsWith(`${prefix}-ge-category-`));
    expect(categories).toHaveLength(5);
    expect(categories.filter((r) => r.status === "completed")).toHaveLength(1);
    expect(categories.every((r) => r.requiredCredits === 3)).toBe(true);
    expect(progress.requirements.every((r) => r.status === "completed")).toBe(false);
  });

  it("uses only the arranged Social Research GE courses and omits TU106 for entrants 68–69", () => {
    const p = program("sociology-031a436556ef");
    const oldPath = "social-research-cohort-66-67";
    const newPath = "social-research-cohort-68-69";
    const old = calculateGraduationProgress([planned("TU106")], p, null, null, oldPath);
    expect(old.courseProgress[0].primaryGroupId).toBe("social-research-general");
    const current = calculateGraduationProgress([planned("TU106"), planned("EL399")], p, null, null, newPath, {}, null,
      placementsFor(p.id, newPath, null, { TU106: "social-research-general", EL399: "social-research-general" }));
    expect(current.completedCredits).toBe(0);
    expect(current.courseProgress.every((r) => r.primaryGroupId === null)).toBe(true);
    expect(p.pathways?.find((path) => path.id === oldPath)?.requirementGroups?.[0].courseCodes).toHaveLength(13);
    expect(p.pathways?.find((path) => path.id === newPath)?.requirementGroups?.[0].courseCodes).toHaveLength(12);
  });

  it("retains the original evidence for supplemented GE course titles and credits", () => {
    const anth = program("sociology-454c741b4a3d");
    const research = program("sociology-031a436556ef");
    expect(anth.courseList?.courses).toHaveLength(319);
    for (const p of [anth, research]) {
      expect(p.courseList?.courses.find((c) => c.code === "EL105")).toMatchObject({
        credits: 3, sourceDocument: "Official-Web-Source-Pages/Registrar-Audit-10021602.html",
      });
      expect(p.courseList?.courses.find((c) => c.code === "LAS101")).toMatchObject({
        credits: 3, page: 14, sourceDocument: "Liberal-Arts/BA-Business-Communication-2021-Current.pdf",
      });
    }
  });

  it("permits SA240 and SA242 in Anthropology faculty electives without counting them twice", () => {
    const p = program("sociology-454c741b4a3d");
    const result = calculateGraduationProgress([planned("SA240"), planned("SA242"), planned("TU121")], p, null, null, null, {}, null,
      placementsFor(p.id, null, null, { SA240: "soc-anth-faculty-electives", SA242: "soc-anth-faculty-electives", TU121: "soc-anth-faculty-electives" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "soc-anth-faculty-electives")?.completedCredits).toBe(6);
    expect(flatten(result.courseGroups).find((g) => g.id === "soc-anth-general-education")?.completedCredits).toBe(3);
    expect(result.courseProgress.find((c) => c.code === "TU121")?.primaryGroupId).toBe("soc-anth-general-education");
    expect(result.completedCredits).toBe(9);
  });

  it("requires a complete Anthropology emphasis instead of four unrelated options", () => {
    const p = program("sociology-454c741b4a3d");
    expect(p.focusOptions).toHaveLength(3);
    expect(p.requirementGroups?.find((g) => g.id === "soc-anth-major-emphasis")?.exclusiveCourseGroups).toHaveLength(78);
    const mixed = calculateGraduationProgress(["SO310", "SO312", "AN241", "AN251"].map((c) => planned(c)), p);
    expect(flatten(mixed.courseGroups).find((g) => g.id === "soc-anth-major-emphasis")?.status).not.toBe("completed");
    expect(mixed.requirements.find((r) => r.id === "soc-anth-major-emphasis")?.status).not.toBe("completed");
    const complete = calculateGraduationProgress(["SO310", "SO312", "SO210", "SO240"].map((c) => planned(c)), p);
    expect(flatten(complete.courseGroups).find((g) => g.id === "soc-anth-major-emphasis")?.status).toBe("completed");
    expect(complete.requirements.find((r) => r.id === "soc-anth-major-emphasis")?.status).toBe("completed");
  });

  it("restricts Social Research faculty electives to its own published 92-course list", () => {
    const p = program("sociology-031a436556ef");
    const group = p.requirementGroups?.find((g) => g.id === "social-research-faculty-electives");
    expect(group?.courseCodes).toHaveLength(92);
    expect(group?.coursePrefixes).toBeUndefined();
    const result = calculateGraduationProgress([planned("SO210"), planned("SA999"), planned(group!.courseCodes![0])], p, null, null, null, {}, null,
      placementsFor(p.id, null, null, { SO210: group!.id, SA999: group!.id }));
    expect(result.courseProgress.find((c) => c.code === "SO210")?.primaryGroupId).toBe("social-research-required-choice");
    expect(result.courseProgress.find((c) => c.code === "SA999")?.primaryGroupId).toBeNull();
    expect(flatten(result.courseGroups).find((g) => g.id === group!.id)?.completedCredits).toBe(3);
  });

  it("caps own-field free electives at six credits, prioritizes completed courses, and preserves major credits", () => {
    const p = program("sociology-031a436556ef");
    const courses = [
      { ...planned("SO210"), progressStatus: "planned" as const },
      { ...planned("SO318"), progressStatus: "in-progress" as const },
      planned("SO241"), planned("SO314"), planned("SA211"), planned("EL202"), planned("EC210"),
    ];
    const result = calculateGraduationProgress(courses, p, null, null, null, {}, null,
      placementsFor(p.id, null, null, {
        SO210: "social-research-free-electives", SO318: "social-research-free-electives",
        SO241: "social-research-free-electives", SO314: "social-research-free-electives", EC210: "social-research-free-electives",
      }));
    const free = flatten(result.courseGroups).find((g) => g.id === "social-research-free-electives");
    expect(free?.completedCredits).toBe(9);
    expect(free?.inProgressCredits).toBe(0);
    expect(free?.plannedCredits).toBe(0);
    expect(result.completedCredits).toBe(15);
    expect(result.inProgressCredits).toBe(0);
    expect(result.plannedCredits).toBe(0);
    expect(result.requirements.find((r) => r.id === "social-research-methods")?.courseStatusByCode.SA211).toBe("completed");
  });

  it.each([
    ["fine-arts-dcd7ee987ff5", "theatre"],
    ["fine-arts-7384647700c1", "tfd-textile"],
    ["fine-arts-ebf62fa28284", "tfd-fashion"],
  ])("uses all five own GE areas and one-credit sports for %s", (id, prefix) => {
    const p = program(id);
    expect(p.requirementGroups?.find((g) => g.id === `${prefix}-ge`)?.childCreditsAreMinimums).toBe(true);
    const geGroup = p.requirementGroups?.find((g) => g.id === `${prefix}-ge`);
    expect(geGroup?.excludeCourseCodes).toEqual(expect.arrayContaining(["TFD102", "TU116"]));
    const barred = calculateGraduationProgress([planned("TFD102"), planned("TU116")], p, null, null, null, {}, null,
      assignmentsFor(id, { TFD102: `${prefix}-ge`, TU116: `${prefix}-ge` }));
    expect(flatten(barred.courseGroups).find((g) => g.id === `${prefix}-ge`)?.completedCredits).toBe(0);
    expect(p.courseList?.courses.find((c) => c.code === "CMM122")?.nameEn)
      .toBe("Creativity and communication in innovation and invention for the healthcare sector");
    expect(p.courseList?.courses.find((c) => c.code === "SN212")?.credits).toBe(1);
    expect(p.courseList?.courses.find((c) => c.code === "AS187")?.credits).toBe(3);
    expect(p.courseList?.courses.find((c) => c.code === "TU431")?.credits).toBe(15);
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["TU101", "FR171", "TU103", "SN212", "TU100"]), p);
    const groups = flatten(result.courseGroups);
    expect(groups.find((g) => g.id === `${prefix}-ge-wellbeing`)?.completedCredits).toBe(1);
    expect(groups.find((g) => g.id === `${prefix}-ge`)?.completedCredits).toBe(13);
    expect(groups.find((g) => g.id === `${prefix}-ge`)?.status).not.toBe("completed");
    const ge = result.requirements.filter((r) => r.id.startsWith(`${prefix}-ge-`));
    expect(ge).toHaveLength(5);
    expect(ge.every((r) => r.status === "completed")).toBe(true);
    const complete = calculateGraduationProgress(plannedFromCatalog(p,
      ["TU101", "FR171", "TU103", "SN212", "TU100", "TU431", "SN213", "SN214"]), p);
    expect(flatten(complete.courseGroups).find((g) => g.id === `${prefix}-ge`)?.completedCredits).toBe(30);
    expect(flatten(complete.courseGroups).find((g) => g.id === `${prefix}-ge`)?.status).toBe("completed");
  });

  it("restores the Theatre minor catalogs without expanding its outside-English pool", () => {
    const p = program("fine-arts-dcd7ee987ff5");
    expect(p.courseList?.courses).toHaveLength(292);
    expect(p.courseList?.courses.filter((c) => /^(DA|MU)/.test(c.code ?? ""))).toHaveLength(28);
    expect(p.courseList?.courses.find((c) => c.code === "MU465")?.nameEn).toBe("Music in Thai Drama and Dance");
    expect(p.courseList?.courses.find((c) => c.code === "TFD102")).toBeUndefined();
    expect(p.courseList?.courses.find((c) => c.code === "TU116")).toBeUndefined();
    const outside = p.requirementGroups?.find((g) => g.id === "theatre-outside");
    expect(outside?.courseCodes).toHaveLength(15);
    expect(outside?.courseCodes).not.toContain("FR171");
    expect(outside?.courseCodes).not.toContain("DA120");
    expect(p.focusOptions?.map((f) => f.id)).toEqual([
      "theatre-general-electives", "theatre-dance-minor", "theatre-music-minor", "theatre-approved-outside-minor",
    ]);
  });

  it("requires DA120 and at least four distinct Dance minor options", () => {
    const p = program("fine-arts-dcd7ee987ff5");
    const focus = "theatre-dance-minor";
    const complete = calculateGraduationProgress(plannedFromCatalog(p, ["DA120", "DA201", "DA225", "DA235", "DA270"]), p, null, null, null, {}, focus);
    expect(flatten(complete.courseGroups).find((g) => g.id === "theatre-minor")?.completedCredits).toBe(15);
    expect(complete.requirements.find((r) => r.id === "theatre-minor-dance-fixed-required")?.status).toBe("completed");
    expect(complete.requirements.find((r) => r.id === "theatre-minor-dance-options-required")?.status).toBe("completed");
    const missing = calculateGraduationProgress(plannedFromCatalog(p, ["DA201", "DA225", "DA235", "DA270", "DA245"]), p, null, null, null, {}, focus);
    expect(missing.requirements.find((r) => r.id === "theatre-minor-dance-fixed-required")?.status).not.toBe("completed");
  });

  it("requires MU200 and four Music options, including restored split-page rows", () => {
    const p = program("fine-arts-dcd7ee987ff5");
    const result = calculateGraduationProgress(plannedFromCatalog(p, ["MU200", "MU201", "MU202", "MU205", "MU465"]), p, null, null, null, {}, "theatre-music-minor");
    expect(flatten(result.courseGroups).find((g) => g.id === "theatre-minor")?.completedCredits).toBe(15);
    expect(result.requirements.find((r) => r.id === "theatre-minor-music-fixed-required")?.status).toBe("completed");
    expect(result.requirements.find((r) => r.id === "theatre-minor-music-options-required")?.status).toBe("completed");
  });

  it.each([
    ["fine-arts-dcd7ee987ff5", "theatre"],
    ["fine-arts-7384647700c1", "tfd-textile"],
    ["fine-arts-ebf62fa28284", "tfd-fashion"],
  ])("bars its own added GE100 free placements for %s", (id, prefix) => {
    const p = program(id);
    const codes = ["GTS101", "CMM121", "IEA101"];
    const result = calculateGraduationProgress(plannedFromCatalog(p, codes), p, null, null, null, {}, null,
      assignmentsFor(p.id, Object.fromEntries(codes.map((code) => [code, `${prefix}-free`]))));
    expect(flatten(result.courseGroups).find((g) => g.id === `${prefix}-free`)?.completedCredits).toBe(0);
    expect(result.courseProgress.every((c) => c.primaryGroupId !== `${prefix}-free`)).toBe(true);
  });

  it.each([
    ["fine-arts-dcd7ee987ff5", "theatre", "THE201"],
    ["fine-arts-7384647700c1", "tfd-textile", "TFD102"],
    ["fine-arts-ebf62fa28284", "tfd-fashion", "TFD102"],
  ])("excludes an own communication-area major overlap from GE for %s", (id, prefix, code) => {
    const p = program(id);
    const result = calculateGraduationProgress(plannedFromCatalog(p, [code]), p, null, null, null, {}, null,
      assignmentsFor(p.id, { [code]: `${prefix}-ge-communication` }));
    expect(flatten(result.courseGroups).find((g) => g.id === `${prefix}-ge`)?.completedCredits).toBe(0);
    expect(result.courseProgress[0].primaryGroupId).not.toBe(`${prefix}-ge-communication`);
  });

  it("restores Liberal Arts named minor and split-page rows as choices", () => {
    const p = program("liberal-arts-8e37fb1c42a4");
    for (const code of ["RE251", "RE491", "GR205", "CH201", "AS236", "LAS425", "KCS211", "KCS337"]) {
      expect(p.courseList?.courses.find((c) => c.code === code)).toMatchObject({
        credits: 3, category: "choice", sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
      });
      expect(p.requirementGroups?.find((g) => g.id === "arts-library-options")?.courseCodes).not.toContain(code);
    }
    expect(p.courseList?.courses.find((c) => c.code === "LAS425")?.nameEn).toBe("Critical Analysis of Digital Texts in English");
    expect(p.courseList?.courses.find((c) => c.code === "KCS337")?.nameEn).toBe("A Historical Perspective on Korean Society");
    expect(p.courseList?.courses.find((c) => c.code === "KCS211")?.nameEn).toBe("Introduction to Culture, Language, and Cross-Cultural Communication in Korean Context");
  });

  it("keeps minor language preparation in GE and out of Liberal Arts elective/free credits", () => {
    const p = program("liberal-arts-8e37fb1c42a4");
    const codes = ["AS173", "AS171", "GR171"];
    const result = calculateGraduationProgress(plannedFromCatalog(p, codes), p);
    expect(flatten(result.courseGroups).find((g) => g.id === "arts-library-ge")?.completedCredits).toBe(9);
    for (const group of ["arts-library-minor", "arts-library-free"]) {
      const moved = calculateGraduationProgress(plannedFromCatalog(p, codes), p, null, null, null, {}, null,
        assignmentsFor(p.id, Object.fromEntries(codes.map((code) => [code, group]))));
      expect(flatten(moved.courseGroups).find((g) => g.id === group)?.completedCredits).toBe(0);
    }
  });

  it("keeps the named DA120 minor exception separate from the general GE100 bans", () => {
    const p = program("fine-arts-dcd7ee987ff5");
    for (const [focus, group] of [["theatre-general-electives", "theatre-minor"], ["theatre-dance-minor", "theatre-free"]]) {
      const result = calculateGraduationProgress(plannedFromCatalog(p, ["DA120"]), p, null, null, null, {}, focus,
        { [courseGroupAssignmentKey(p.id, null, focus, "DA120")]: group });
      expect(flatten(result.courseGroups).find((g) => g.id === group)?.completedCredits).toBe(0);
    }
    expect(p.sourceNoteEn).toContain("requires faculty clarification");
  });

  it.each(["political-science-5de206cd398f", "political-science-0e6dd93aec31", "political-science-c59123a7db69"])("maps the Political Science วฬ exclusion to SN with the correct group scope for %s", (id) => {
    const p = program(id);
    for (const focus of ["pol-general-electives", "pol-minor-approved-outside"]) {
      const result = calculateGraduationProgress([planned("SN212", 1)], p, null, null, null, {}, focus,
        { [courseGroupAssignmentKey(p.id, null, focus, "SN212")]: "pol-minor" });
      expect(result.completedCredits).toBe(0);
      expect(result.courseProgress[0].primaryGroupId).toBeNull();
    }
    const free = calculateGraduationProgress([planned("SN212", 1)], p, null, null, null, {}, null,
      assignmentsFor(p.id, { SN212: "pol-free" }));
    expect(flatten(free.courseGroups).find((g) => g.id === "pol-free")?.completedCredits).toBe(1);
  });

  it("excludes Thai Economics GE100 from both elective blocks even after manual placement", () => {
    const p = program("economics-29f0bed123fa");
    for (const groupId of ["econ-minor", "econ-free"]) {
      const codes = ["TU101", "EL105", "FR171"];
      const result = calculateGraduationProgress(codes.map((code) => planned(code)), p, null, null, null, {}, null,
        assignmentsFor(p.id, Object.fromEntries(codes.map((code) => [code, groupId]))));
      expect(flatten(result.courseGroups).find((g) => g.id === groupId)?.completedCredits).toBe(0);
      expect(result.courseProgress.every((c) => c.primaryGroupId !== groupId)).toBe(true);
    }
  });

  it("permits Thai Economics foreign-language free credits while keeping its minor outside Economics", () => {
    const p = program("economics-29f0bed123fa");
    const result = calculateGraduationProgress(["JP213", "CM461", "EC210"].map((code) => planned(code)), p, null, null, null, {}, null,
      assignmentsFor(p.id, { JP213: "econ-free", CM461: "econ-minor", EC210: "econ-minor" }));
    expect(flatten(result.courseGroups).find((g) => g.id === "econ-free")?.completedCredits).toBe(3);
    expect(flatten(result.courseGroups).find((g) => g.id === "econ-minor")?.completedCredits).toBe(3);
    expect(result.courseProgress.find((c) => c.code === "EC210")?.primaryGroupId).toBeNull();
  });

  it.each([
    ["business-9525c8bcfc03", "finance"],
    ["business-a1b0dc37f6cf", "marketing"],
    ["business-f78c3d202bbe", "finance"],
  ])("enforces international BBA outsider/exchange restrictions for %s", (id, kind) => {
    const p = program(id);
    const codes = ["BA291", "AC291", "BA335"];
    for (const suffix of ["free", "optional"]) {
      const result = calculateGraduationProgress(codes.map((code) => planned(code)), p, null, null, null, {}, null,
        assignmentsFor(p.id, Object.fromEntries(codes.map((code) => [code, `bba-int-${kind}-${suffix}`]))));
      expect(result.completedCredits).toBe(0);
      expect(result.courseProgress.every((c) => c.primaryGroupId === null)).toBe(true);
    }
  });

  it("keeps the approved agreement-based minor separate from the free-elective cap", () => {
    const p = program("sociology-031a436556ef");
    const focus = "social-research-approved-minor";
    expect(p.focusOptions?.map((f) => f.id)).toEqual(["social-research-free-elective-option", focus]);
    expect(p.focusOptions?.find((f) => f.id === focus)?.descriptionEn).toContain("approved exchange agreement");
    const result = calculateGraduationProgress(["SO210", "SO241", "SO314"].map((c) => planned(c)), p, null, null, null, {}, focus,
      placementsFor(p.id, null, focus, { SO210: "social-research-free-electives", SO241: "social-research-free-electives", SO314: "social-research-free-electives" }));
    expect(result.completedCredits).toBe(9);
    expect(flatten(result.courseGroups).find((g) => g.id === "social-research-free-electives")?.completedCredits).toBe(9);
    expect(flatten(result.courseGroups).find((g) => g.id === "social-research-free-electives")?.status).not.toBe("completed");
  });
});
