import { describe, expect, it } from "vitest";
import {
  CURRICULUM_FACULTIES,
  CURRICULUM_PROGRAMS,
  calculateGraduationProgress,
  courseGroupAssignmentKey,
  curriculumSourceHref,
  normalizeCourseCode,
  type CurriculumProgram,
} from "./curriculum";
import type { ExemptedCourse, PlannedCourse } from "./types";

function plannedCourse(
  code: string,
  credits: string,
  planYear: PlannedCourse["planYear"],
  planTerm: PlannedCourse["planTerm"],
): PlannedCourse {
  return {
    id: `${code}-${planYear}-${planTerm}`,
    academicYear: 2569,
    semester: planTerm,
    code,
    nameTh: code,
    nameEn: code,
    section: "001",
    credits,
    studyTime: "",
    testTime: "",
    campus: "",
    instructor: "",
    capacity: 0,
    enrolled: 0,
    available: 0,
    note: "",
    planYear,
    planTerm,
  };
}

const fixtureProgram: CurriculumProgram = {
  id: "fixture",
  facultyId: "fixture-faculty",
  nameTh: "หลักสูตรทดสอบ",
  nameEn: "Fixture program",
  sourceLanguage: "en",
  sourceUrl: "https://example.test/curriculum",
  curriculumYear: "2569",
  totalCredits: 12,
  dataStatus: "detailed",
  sourceDocument: "fixture.pdf",
  requirements: [
    {
      id: "required-core",
      nameTh: "วิชาบังคับ",
      nameEn: "Required core",
      type: "courses",
      courseCodes: ["AA 101", "BB102"],
    },
    {
      id: "choice",
      nameTh: "วิชาเลือก",
      nameEn: "Choice",
      type: "courses",
      courseCodes: ["CC103", "DD104"],
      requiredCourses: 1,
    },
    {
      id: "missing",
      nameTh: "วิชาที่ยังขาด",
      nameEn: "Missing course",
      type: "courses",
      courseCodes: ["EE105"],
    },
  ],
  pathways: [],
};

describe("curriculum catalog", () => {
  it("includes every row from the local faculty and major inventory", () => {
    expect(CURRICULUM_PROGRAMS).toHaveLength(163);
    expect(CURRICULUM_FACULTIES).toHaveLength(26);
    const facultyIds = new Set(CURRICULUM_FACULTIES.map((faculty) => faculty.id));
    expect(CURRICULUM_PROGRAMS.every((program) => facultyIds.has(program.facultyId))).toBe(true);
  });

  it("only attaches totals that have a verified curriculum match", () => {
    const verified = CURRICULUM_PROGRAMS.filter((program) => program.totalCredits !== null);
    const catalogOnly = CURRICULUM_PROGRAMS.filter((program) => program.dataStatus === "catalog");

    expect(verified.length).toBeGreaterThan(70);
    expect(catalogOnly.every((program) => program.totalCredits === null)).toBe(true);
    expect(verified.every((program) => (program.totalCredits ?? 0) > 0)).toBe(true);
  });

  it("uses the newest exact totals found in the local curriculum collection", () => {
    const totalFor = (facultyId: string, name: string) => CURRICULUM_PROGRAMS.find(
      (program) => program.facultyId === facultyId && program.nameTh.includes(name),
    )?.totalCredits;

    expect(totalFor("allied-health", "กายภาพบำบัด")).toBe(132);
    expect(totalFor("nursing", "พยาบาลศาสตรบัณฑิต")).toBe(131);
    expect(totalFor("liberal-arts", "วิชาเอกภาษาศาสตร์")).toBe(138);
    expect(totalFor("global-studies", "ความยั่งยืนโลก")).toBe(129);
    expect(totalFor("siit", "B.Eng. Chemical Engineering")).toBe(136);
    expect(totalFor("innovation", "การจัดการมรดกวัฒนธรรม")).toBe(129);
    expect(totalFor("sociology", "การวิจัยทางสังคม")).toBe(129);
  });

  it("keeps regular and special Science course lists separate", () => {
    const codesFor = (programId: string) => new Set(
      CURRICULUM_PROGRAMS.find((program) => program.id === programId)?.courseList?.courses
        .map((course) => normalizeCourseCode(course.code ?? "")) ?? [],
    );
    const csRegular = codesFor("science-d0afe55df7c3");
    const csSpecial = codesFor("science-d91c46418b12");
    const mathRegular = CURRICULUM_PROGRAMS.find((program) => program.id === "science-52fb4edd143e")?.courseList?.courses ?? [];
    const mathSpecial = CURRICULUM_PROGRAMS.find((program) => program.id === "science-b7117e9447fc")?.courseList?.courses ?? [];
    const statsRegular = codesFor("science-d8882ff5dcad");
    const statsSpecial = codesFor("science-b54a1bd8bfa1");
    const mathSpecialCodes = new Set(mathSpecial.map((course) => normalizeCourseCode(course.code ?? "")));
    const statsRegularCourses = CURRICULUM_PROGRAMS.find((program) => program.id === "science-d8882ff5dcad")?.courseList?.courses ?? [];
    const statsSpecialCourses = CURRICULUM_PROGRAMS.find((program) => program.id === "science-b54a1bd8bfa1")?.courseList?.courses ?? [];
    const dataScienceInnovation = CURRICULUM_PROGRAMS.find((program) => program.id === "interdisciplinary-65ac672f82c5");

    const regularComputerScienceOnly = ["CS213", "CS217", "CS221", "CS222", "CS241", "CS242", "CS314", "CS331", "CS332"];
    const specialComputerScienceOnly = ["CS216", "CS233", "CS234", "CS262", "CS263", "CS264", "CS362", "CS363", "CS364", "CS367"];
    for (const code of regularComputerScienceOnly) {
      expect(csRegular, `${code} should be in regular Computer Science`).toContain(code);
      expect(csSpecial, `${code} should not leak into special Computer Science`).not.toContain(code);
    }
    for (const code of specialComputerScienceOnly) {
      expect(csSpecial, `${code} should be in special Computer Science`).toContain(code);
      expect(csRegular, `${code} should not leak into regular Computer Science`).not.toContain(code);
    }
    // Own joint2566 PDF section5 permits these other-major courses as free
    // electives through the published minor lists. They are not compulsory.
    for (const [programId, codes] of [["science-d91c46418b12", ["CS223", "CS372"]], ["science-d0afe55df7c3", ["CS361"]]] as const) {
      const p = CURRICULUM_PROGRAMS.find((item) => item.id === programId);
      for (const code of codes) {
        const course = p?.courseList?.courses.find((item) => item.code === code);
        expect(course).toBeDefined();
        expect(course?.category).not.toBe("required");
      }
    }
    expect(mathRegular.some((course) => course.code === "MA253")).toBe(false);
    expect(mathSpecial.some((course) => course.code === "MA253")).toBe(true);
    expect(["MA313", "MA351", "MA412"].every((code) => mathSpecialCodes.has(code))).toBe(true);
    expect(mathSpecialCodes.has("MA213")).toBe(true);
    expect(mathSpecialCodes.has("MA252")).toBe(false);
    expect(["MA213", "MA221", "MA313", "MA351", "MA412"].every((code) =>
      mathSpecial.some((course) => course.code === code && course.category === "required"),
    )).toBe(true);
    expect(statsRegular).toContain("ST246");
    expect(statsRegular).not.toContain("ST271");
    expect(statsRegular).not.toContain("ST276");
    expect(statsRegular).not.toContain("EL202");
    expect(statsRegularCourses.some((course) => normalizeCourseCode(course.code ?? "") === "EL202")).toBe(false);
    expect(statsRegular).toContain("ST422");
    expect(statsRegular).toContain("ST431");
    expect(statsRegularCourses.find((course) => normalizeCourseCode(course.code ?? "") === "ST422")?.category).toBe("required");
    expect(statsRegularCourses.find((course) => normalizeCourseCode(course.code ?? "") === "ST431")?.category).toBe("required");
    expect(statsRegularCourses.find((course) => normalizeCourseCode(course.code ?? "") === "ST422")?.groupTh).toContain("โครงการภาคปกติ");
    expect(statsSpecial).toContain("ST271");
    expect(statsSpecial).toContain("ST276");
    expect(statsSpecial).toContain("EL202");
    // PDF p.23 also offers ST246 in Data Analytics' separate minor/elective pool.
    expect(statsSpecial).toContain("ST246");
    expect(statsSpecial).not.toContain("ST339");
    expect(statsSpecial).not.toContain("CS103");
    const sharedStatisticsCourses = [
      "AM101", "AM102", "MA131", "CS104", "EL395", "ST190", "ST211", "ST212",
      "ST221", "ST321", "ST322", "ST332", "ST351", "ST376",
    ];
    expect(sharedStatisticsCourses.every((code) => statsSpecial.has(code))).toBe(true);
    expect(statsSpecialCourses
      .some((course) => course.groupTh?.includes("โครงการภาคปกติ"))).toBe(false);
    expect(statsSpecialCourses.find((course) => normalizeCourseCode(course.code ?? "") === "ST351")?.category).toBe("choice");
    expect(statsSpecialCourses.find((course) => normalizeCourseCode(course.code ?? "") === "ST351")?.groupTh).toContain("โครงการภาคพิเศษ");
    for (const code of ["ST351", "ST422", "ST431"]) {
      expect(statsSpecialCourses.find((course) => normalizeCourseCode(course.code ?? "") === code)?.category).toBe("choice");
    }
    expect(dataScienceInnovation?.nameTh).toContain("โครงการพิเศษ");
    expect(dataScienceInnovation?.courseList?.courses.some((course) => normalizeCourseCode(course.code ?? "") === "DSI201")).toBe(true);
  });

  it("keeps international and regular programs on their own curriculum sources", () => {
    const programFor = (programId: string) => CURRICULUM_PROGRAMS.find((program) => program.id === programId);
    const codesFor = (programId: string) => new Set(
      programFor(programId)?.courseList?.courses
        .map((course) => normalizeCourseCode(course.code ?? "")) ?? [],
    );

    const bbaInternational = programFor("business-f78c3d202bbe");
    const bbaThai = programFor("business-06b35a75eea2");
    const bbaInternationalAccounting = codesFor("business-acc03835fb20");
    expect(bbaInternational?.sourceDocument).toBe("Thammasat-Business-School/BBA-International-2566.pdf");
    expect(bbaInternational?.courseList?.sourceDocument).toBe("Thammasat-Business-School/BBA-International-2566.pdf");
    expect(bbaThai?.sourceDocument).toBe("Thammasat-Business-School/BBA-Thai-2566.pdf");
    expect(bbaThai?.courseList?.sourceDocument).toBe("Thammasat-Business-School/BBA-Thai-2566.pdf");
    expect(bbaInternationalAccounting).toContain("AC311");
    expect(bbaInternationalAccounting).toContain("AC411");
    expect(programFor("business-acc03835fb20")?.sourceDocument)
      .toBe("Thammasat-Business-School/BAcc-International-Accounting-2023.pdf");
    // FN211 appears in Accounting's optional Finance list (PDF p.5).
    expect(bbaInternationalAccounting).toContain("FN211");
    expect(programFor("business-acc03835fb20")?.courseList?.courses.find((course) => course.code === "FN211")?.category)
      .toBe("elective");

    const dxInternational = programFor("innovation-cc07fde39ebb");
    const dxThai = programFor("innovation-2eac5abf179c");
    expect(dxInternational?.sourceDocument).toBe("College-of-Innovation/BSc-Digital-Transformation-Innovation-International-2570.pdf");
    expect(dxInternational?.courseList?.sourceDocument).toBe(dxInternational?.sourceDocument);
    expect(dxInternational?.curriculumYear).toBe("2570");
    expect(dxInternational?.totalCredits).toBe(120);
    expect(dxInternational?.courseList?.courses).toHaveLength(59);
    expect(dxThai?.courseList?.courses.some((course) => course.code === "DX210"
      && course.nameEn?.toLowerCase() === "principle of programming")).toBe(true);

    const socialPolicyInternational = programFor("social-administration-0724562a4b23");
    const socialPolicyRegular = programFor("social-administration-4ae02477ff20");
    const internationalSocialPolicyCodes = codesFor("social-administration-0724562a4b23");
    const regularSocialPolicyCodes = codesFor("social-administration-4ae02477ff20");
    expect(socialPolicyInternational?.sourceDocument)
      .toBe("Social-Administration/BA-Social-Policy-Development-International-2566-Full.pdf");
    expect(socialPolicyInternational?.totalCredits).toBe(132);
    expect(socialPolicyRegular?.sourceDocument)
      .toBe("Official-Web-Source-Pages/Registrar-Social-Policy-Development-2568.html");
    expect(socialPolicyRegular?.totalCredits).toBe(126);
    expect(internationalSocialPolicyCodes).toContain("SPD110");
    expect(internationalSocialPolicyCodes).not.toContain("PSD110");
    expect(internationalSocialPolicyCodes).not.toContain("PY211");
    expect(regularSocialPolicyCodes).toContain("PSD110");
    expect(regularSocialPolicyCodes).not.toContain("SPD201");
  });

  it("keeps shared Fine Arts courses separate from Textile and Fashion major courses", () => {
    const textile = CURRICULUM_PROGRAMS.find((program) => program.id === "fine-arts-7384647700c1");
    const fashion = CURRICULUM_PROGRAMS.find((program) => program.id === "fine-arts-ebf62fa28284");
    const textileCourses = new Map(
      (textile?.courseList?.courses ?? []).map((course) => [normalizeCourseCode(course.code ?? ""), course]),
    );
    const fashionCourses = new Map(
      (fashion?.courseList?.courses ?? []).map((course) => [normalizeCourseCode(course.code ?? ""), course]),
    );

    expect(textile?.courseList?.sourceDocument).toBe("Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf");
    expect(fashion?.courseList?.sourceDocument).toBe("Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf");
    expect(textileCourses.has("TFD100")).toBe(true);
    expect(fashionCourses.has("TFD100")).toBe(true);
    expect(textileCourses.get("TFD100")?.majorHeading).toBeNull();
    expect(fashionCourses.get("TFD100")?.majorHeading).toBeNull();
    expect(textileCourses.get("FA216")?.majorHeading).toBeNull();
    expect(fashionCourses.get("FA216")?.majorHeading).toBeNull();
    expect(textileCourses.get("TTD110")?.majorHeading).toBe("ออกแบบสิ่งทอ");
    expect(textileCourses.has("TTD462")).toBe(true);
    expect(textileCourses.has("FSD120")).toBe(false);
    expect(fashionCourses.get("FSD120")?.majorHeading).toBe("ออกแบบแฟชั่น");
    expect(fashionCourses.has("TTD110")).toBe(false);
    for (const p of [textile, fashion]) {
      const appendix = p?.courseList?.courses.filter((course) => course.page && course.page > 21) ?? [];
      expect(appendix.length).toBeGreaterThan(0);
      expect(appendix.every((course) => course.category === "choice"
        && course.groupEn?.startsWith("General education choices:"))).toBe(true);
    }
  });

  it("keeps the Business Communication dual-degree curriculum on its SIP source", () => {
    const dualDegree = CURRICULUM_PROGRAMS.find((program) => program.id === "liberal-arts-be9b069c22f1");
    const businessJapanese = CURRICULUM_PROGRAMS.find((program) => program.id === "liberal-arts-421ed5f7b08c");
    const dualCodes = new Set(
      dualDegree?.courseList?.courses.map((course) => normalizeCourseCode(course.code ?? "")) ?? [],
    );
    const dualCoursesByCode = new Map(
      (dualDegree?.courseList?.courses ?? []).map((course) => [normalizeCourseCode(course.code ?? ""), course]),
    );
    const japaneseCodes = new Set(
      businessJapanese?.courseList?.courses.map((course) => normalizeCourseCode(course.code ?? "")) ?? [],
    );

    expect(dualDegree?.sourceDocument).toBe("Liberal-Arts/BA-Business-Communication-SIP-Current.pdf");
    expect(dualDegree?.totalCredits).toBe(146);
    expect(dualDegree?.courseList?.sourceDocument).toBe("Liberal-Arts/BA-Business-Communication-SIP-Current.pdf");
    expect(dualCodes).toContain("BUS110");
    expect(dualCodes).toContain("BUS280");
    expect(dualCodes).toContain("BUS281");
    expect(dualCodes).toContain("KB110");
    expect(dualCodes).not.toContain("BUS480");
    expect(dualCoursesByCode.get("KB110")?.category).toBe("listed");
    expect(dualDegree?.requirements.find((requirement) => requirement.id === "business-communication-dual-predeparture")?.courseCodes)
      .toEqual(["BUS280", "BUS281"]);
    expect(businessJapanese?.sourceDocument).toBe("Liberal-Arts/BA-Business-Communication-2021-Current.pdf");
    expect(japaneseCodes).toContain("JB110");
    expect(japaneseCodes).not.toContain("KB110");
    expect(japaneseCodes).not.toContain("BUS110");
  });

  it("keeps route-dependent architecture totals explicit", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "architecture" && item.nameEn.includes("Interior Architecture"),
    );
    expect(program?.dataStatus).toBe("pathway");
    expect(program?.totalCredits).toBeNull();
    expect(program?.pathways.map((pathway) => pathway.totalCredits)).toEqual([138, 144]);

    const progress = calculateGraduationProgress([], program!, 1, 1, "minor-route");
    expect(progress.totalCredits).toBe(144);
    expect(progress.remainingCredits).toBe(144);
  });

  it("exposes separate TEP majors and TEPE study tracks with source-specific totals", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "engineering" && item.nameEn.includes("Thammasat English Program of Engineering"),
    );
    expect(program?.dataStatus).toBe("pathway");
    expect(program?.pathways).toHaveLength(20);
    expect(program?.pathways.filter((pathway) => !pathway.id.endsWith("-exchange") && !pathway.id.endsWith("-internship") && !pathway.id.endsWith("-partner"))
      .map((pathway) => pathway.totalCredits)).toEqual([144, 143, 146, 148, 150, 151, 150, 150]);
  });

  it("turns inventory source text into a safe link when one is available", () => {
    expect(curriculumSourceHref("www.sci.tu.ac.th")).toBe("https://www.sci.tu.ac.th");
    expect(curriculumSourceHref("www.tuadmissions.in.th และ https://admission.engr.tu.ac.th/"))
      .toBe("https://admission.engr.tu.ac.th/");
    expect(curriculumSourceHref("-")).toBeNull();
  });
});

describe("graduation progress", () => {
  it("classifies the existing 4-year plan around the saved current term", () => {
    const progress = calculateGraduationProgress([
      plannedCourse("AA 101", "3", 1, 1),
      plannedCourse("AA101", "3", 3, 1),
      plannedCourse("BB102", "3", 2, 1),
      plannedCourse("CC103", "3", 2, 2),
    ], fixtureProgram, 2, 1);

    expect(progress.completedCredits).toBe(3);
    expect(progress.inProgressCredits).toBe(3);
    expect(progress.plannedCredits).toBe(3);
    expect(progress.remainingCredits).toBe(3);
    expect(progress.completionPercentage).toBe(25);
    expect(progress.requirements.find((item) => item.id === "required-core")?.status).toBe("in-progress");
    expect(progress.requirements.find((item) => item.id === "choice")?.status).toBe("planned");
    expect(progress.requirements.find((item) => item.id === "missing")?.missingCourseCodes).toEqual(["EE105"]);
  });

  it("uses explicit student-selected statuses without needing a current term", () => {
    const progress = calculateGraduationProgress([
      plannedCourse("AA101", "3", 4, 1),
      plannedCourse("BB102", "3", 1, 1),
      plannedCourse("CC103", "3", 2, 2),
    ], fixtureProgram, null, null, null, {
      AA101: "completed",
      BB102: "in-progress",
      CC103: "planned",
    });

    expect(progress.completedCredits).toBe(3);
    expect(progress.inProgressCredits).toBe(3);
    expect(progress.plannedCredits).toBe(3);
  });

  it("normalizes course codes and never double-counts the same course", () => {
    expect(normalizeCourseCode(" tu-100 ")).toBe("TU100");
    const progress = calculateGraduationProgress([
      plannedCourse("AA-101", "3", 1, 1),
      plannedCourse("AA 101", "3", 1, 2),
    ], fixtureProgram, 2, 1);

    expect(progress.completedCredits).toBe(3);
  });

  it("counts exempted courses as completed credit and includes them in requirement progress once", () => {
    const exemption = plannedCourse("AA 101", "3", 1, 1) as ExemptedCourse;
    const progress = calculateGraduationProgress(
      [plannedCourse("AA101", "3", 2, 1)],
      fixtureProgram,
      null,
      null,
      null,
      {},
      null,
      {},
      [],
      [exemption],
    );

    expect(progress.completedCredits).toBe(3);
    expect(progress.plannedCredits).toBe(0);
    expect(progress.courseProgress).toHaveLength(1);
    expect(progress.courseProgress[0]).toMatchObject({ code: "AA101", source: "exemption", status: "completed", credits: 3 });
    expect(progress.requirements.find((requirement) => requirement.id === "required-core")?.courseStatusByCode.AA101).toBe("completed");
    expect(progress.requirements.find((requirement) => requirement.id === "required-core")?.matchedCourseCodes).toContain("AA101");
  });

  it("leaves unknown totals unavailable instead of guessing", () => {
    const program = { ...fixtureProgram, totalCredits: null, dataStatus: "catalog" as const, requirements: [] };
    const progress = calculateGraduationProgress([plannedCourse("TU100", "3", 1, 1)], program, 2, 1);

    expect(progress.totalCredits).toBeNull();
    expect(progress.remainingCredits).toBeNull();
    expect(progress.completionPercentage).toBeNull();
  });

  it("maps SA110 through the published Sociology and Anthropology hierarchy", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    );
    expect(program?.requirementGroups?.some((group) => group.id === "soc-anth-major-common")).toBe(true);

    const progress = calculateGraduationProgress(
      [plannedCourse("SA110", "3", 1, 1)],
      program!,
      2,
      1,
    );
    const course = progress.courseProgress[0];

    expect(course.code).toBe("SA110");
    expect(course.primaryGroupId).toBe("soc-anth-major-common");
    expect(course.groupPath.map((group) => group.id)).toEqual([
      "soc-anth-specific",
      "soc-anth-major",
      "soc-anth-major-common",
    ]);
    expect(progress.requirements.find((requirement) => requirement.id === "soc-anth-major-common")?.courseStatusByCode.SA110)
      .toBe("completed");
    expect(progress.courseGroups.find((group) => group.id === "soc-anth-specific")?.requiredCredits).toBe(87);
    expect(progress.courseGroups.find((group) => group.id === "soc-anth-specific")?.childGroups
      .find((group) => group.id === "soc-anth-major")?.childGroups
      .find((group) => group.id === "soc-anth-major-common")?.completedCredits).toBe(3);
  });

  it("lets a student place an otherwise unmapped course into a curriculum group", () => {
    const program = {
      ...fixtureProgram,
      requirementGroups: [{ id: "free", nameTh: "เลือกเสรี", nameEn: "Free electives", requiredCredits: 3 }],
    };
    const progress = calculateGraduationProgress(
      [plannedCourse("XX999", "3", 1, 1)],
      program,
      null,
      null,
      null,
      {},
      null,
      { [courseGroupAssignmentKey(program.id, null, null, "XX999")]: "free" },
    );

    expect(progress.courseProgress[0].primaryGroupId).toBe("free");
    expect(progress.courseGroups.find((group) => group.id === "unmapped-courses")).toBeUndefined();
    expect(progress.courseGroups.find((group) => group.id === "free")?.courses.map((course) => course.code))
      .toEqual(["XX999"]);
  });
});
