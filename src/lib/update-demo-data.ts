import "server-only";

import { CURRICULUM_FACULTIES, CURRICULUM_PROGRAMS, calculateGraduationProgress, curriculumSourceHref } from "@/lib/curriculum";
import type { GraduationProgress } from "@/lib/curriculum";
import { createScheduleSeed } from "@/lib/schedule-seed";
import type { PlannedCourse } from "@/lib/types";
import type { CreditSummary } from "@/components/GraduationCreditSummary";

const summary = (progress: GraduationProgress): CreditSummary => ({
  totalCredits: progress.totalCredits,
  completedCredits: progress.completedCredits,
  inProgressCredits: progress.inProgressCredits,
  plannedCredits: progress.plannedCredits,
  remainingCredits: progress.remainingCredits,
  completionPercentage: progress.completionPercentage,
});

/** Public demo data comes from the catalog, never a visitor's account or plan. */
function buildUpdateDemoData() {
  const program = CURRICULUM_PROGRAMS.find((item) => item.id === "engineering-0edafac2c4cc")!;
  const faculty = CURRICULUM_FACULTIES.find((item) => item.id === program.facultyId)!;
  const pathway = program.pathways[0];
  const focus = (pathway?.focusOptions ?? program.focusOptions)?.[0];
  const catalog = [...new Map((pathway?.courseList ?? program.courseList)?.courses
    .filter((course) => course.code && course.credits && course.category === "required")
    .map((course) => [course.code, course])).values()];
  const courses: PlannedCourse[] = catalog.slice(0, 24).map((course, index) => ({
    id: `example-${course.code}`, academicYear: 2569, semester: 1,
    code: course.code!, nameTh: course.nameTh ?? course.code!, nameEn: course.nameEn ?? course.nameTh ?? course.code!,
    section: "001", credits: String(course.credits), studyTime: "", testTime: "", campus: "", instructor: "",
    capacity: 40, enrolled: 20, available: 20, note: "", planYear: index < 12 ? 1 : 2, planTerm: index % 2 ? 2 : 1,
  }));
  const completed = Object.fromEntries(courses.slice(0, 12).map((course) => [course.code, "completed" as const]));
  const statuses = Object.fromEntries(courses.map((course, index) => [course.code,
    index < 12 ? "completed" as const : index < 18 ? "in-progress" as const : "planned" as const,
  ]));
  const calculate = (plan: PlannedCourse[], overrides: typeof statuses) => calculateGraduationProgress(
    plan, program, null, null, pathway?.id ?? null, overrides, focus?.id ?? null,
  );
  const progress = calculate(courses, statuses);
  const sharedCourses = courses.slice(0, 6);
  const exemptions = courses.slice(6, 7);

  return {
    faculty: { th: faculty.nameTh, en: faculty.nameEn },
    program: { th: program.nameTh, en: program.nameEn },
    summaries: [summary(calculate([], {})), summary(calculate(courses.slice(0, 12), completed)), summary(progress)],
    groups: progress.courseGroups,
    sourceHref: curriculumSourceHref(pathway?.sourceUrl ?? program.sourceUrl),
    sharedCourses, exemptions,
    seed: createScheduleSeed(sharedCourses, { exemptedCourses: exemptions }),
  };
}

export type UpdateDemoData = ReturnType<typeof buildUpdateDemoData>;

let demoData: UpdateDemoData | undefined;

export function createUpdateDemoData(): UpdateDemoData {
  return demoData ??= buildUpdateDemoData();
}
