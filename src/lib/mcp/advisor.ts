import "server-only";

import type { CloudSchedule } from "@/lib/appwrite";
import { readAcademicProfile, readCourseGroupAssignments, readCourseProgress } from "@/lib/academic-preferences";
import { parseCampusId, RANGSIT_CAMPUS_ID } from "@/lib/campus";
import type { GraduationProgress, RequirementGroupProgress } from "@/lib/curriculum";
import { publicCurriculumPrograms } from "@/lib/curriculum-data-server";
import {
  calculateGraduationProgress, curriculumSourceHref, findCurriculumFocusOption, findCurriculumPathway, focusOptionsForProgram,
} from "@/lib/curriculum-progress";
import { appwriteQuery, anyOf, fetchRows, sanitizeCourseRow, uniqueRowsById } from "@/lib/course-catalog";
import { normalizeCourseCode } from "@/lib/course-code";
import { courseNeedsQuotaCheck, findConflicts, parseMeetings } from "@/lib/schedule";
import type { Course, PlannedCourse } from "@/lib/types";

const LOOKUP_LIMIT = 20;
const RECOMMENDATION_ROW_LIMIT = 48;
const RECOMMENDATION_CODE_LIMIT = 8;
const TIMETABLE_LIMIT = 32;
const MCP_COURSE_FIELDS = [
  "academic_year", "semester", "course_code", "class_name", "class_name_th", "class_name_en",
  "section", "credits", "study_time", "test_time", "campus_id", "campus_name", "instructor",
  "course_details", "class_note",
];
export const registrationNote = "Check official TU registration for prerequisites, quota permissions, credit limits, and current availability.";

type Slot = { planYear?: number; planTerm?: PlannedCourse["planTerm"] };
type Term = { academicYear: number; semester: 1 | 2 | 3; campusId?: number };
type Names = { nameTh: string; nameEn: string };

function label({ nameTh, nameEn }: Names) {
  return { nameTh: nameTh.slice(0, 240), nameEn: nameEn.slice(0, 240) };
}

function knownCredits(course: Course) {
  const credits = Number.parseFloat(course.credits);
  return Number.isFinite(credits) && credits >= 0 && credits <= 60 ? credits : null;
}

function shortTimings(course: Course) {
  return { ...course, studyTime: course.studyTime.slice(0, 1024), testTime: course.testTime.slice(0, 1024) };
}

export function timetableCourse(course: Course) {
  return {
    ...label(course), code: course.code.slice(0, 24), section: course.section.slice(0, 32),
    academicYear: course.academicYear, semester: course.semester, credits: knownCredits(course),
    campusId: course.campusId || null, campus: course.campus.slice(0, 120),
    studyTime: course.studyTime.slice(0, 1024), examTime: course.testTime.slice(0, 1024),
  };
}

function catalogCourse(course: Course) {
  return {
    ...timetableCourse(course),
    sectionId: course.id,
    instructor: course.instructor.slice(0, 240),
    courseDetails: course.courseDetails?.slice(0, 1000) || null,
    registrationNotes: course.note.slice(0, 600) || null,
    quotaOrPermissionNote: courseNeedsQuotaCheck(course),
  };
}

function selectedSlot(schedule: CloudSchedule | null, slot: Slot) {
  return {
    planYear: slot.planYear ?? schedule?.activePlanYear ?? 1,
    planTerm: slot.planTerm ?? schedule?.activePlanTerm ?? 1,
  };
}

function coursesInSlot(schedule: CloudSchedule | null, slot: Slot) {
  const { planYear, planTerm } = selectedSlot(schedule, slot);
  return schedule?.courses.filter((course) => course.planYear === planYear && course.planTerm === planTerm) ?? [];
}

function snapshotDate(schedule: CloudSchedule | null) {
  return schedule && Number.isFinite(schedule.updatedAt) ? new Date(schedule.updatedAt).toISOString() : null;
}

export function savedTimetable(schedule: CloudSchedule | null, slot: Slot) {
  const courses = coursesInSlot(schedule, slot);
  const visible = courses.slice(0, TIMETABLE_LIMIT).map(shortTimings);
  const conflicts = findConflicts(visible);
  const populatedSlots = new Map<string, { planYear: number; planTerm: number; courseCount: number }>();
  for (const { planYear, planTerm } of schedule?.courses ?? []) {
    const key = `${planYear}:${planTerm}`;
    const count = populatedSlots.get(key)?.courseCount ?? 0;
    populatedSlots.set(key, { planYear, planTerm, courseCount: count + 1 });
  }
  return {
    status: schedule ? "saved" : "no-synced-plan",
    lastSyncedAt: snapshotDate(schedule),
    slot: selectedSlot(schedule, slot),
    populatedSlots: [...populatedSlots.values()].sort((a, b) => a.planYear - b.planYear || a.planTerm - b.planTerm),
    knownCreditsInSlot: courses.reduce((sum, course) => sum + (knownCredits(course) ?? 0), 0),
    courses: visible.map((course) => ({ ...timetableCourse(course), courseId: course.id })),
    conflicts: conflicts.slice(0, 20).map(({ kind, first, second, detail }) => ({ kind, first, second, detail })),
    truncated: visible.length < courses.length || conflicts.length > 20,
    note: schedule ? "The default slot is the last saved planner selection. Conflicts use the saved class and exam times."
      : "No plan has synced to this account yet. Open the planner and sync your plan first; device-only plans are not visible here.",
  };
}

async function querySections(term: Term, query: Parameters<typeof fetchRows>[2][number], limit: number) {
  const queries = [query];
  if (term.campusId !== undefined) queries.push(appwriteQuery("equal", "campus_id", [term.campusId]));
  const response = await fetchRows(term.academicYear, term.semester, queries, limit + 1, MCP_COURSE_FIELDS);
  if (!response.ok) throw new Error("Course catalog unavailable.");
  const data = await response.json();
  if (!Array.isArray(data?.rows)) throw new Error("Invalid course catalog response.");
  return {
    courses: uniqueRowsById(data.rows.slice(0, limit)).map(sanitizeCourseRow),
    truncated: data.rows.length > limit,
  };
}

export async function lookupCourse(term: Term, query: string) {
  const possibleCode = query.toUpperCase().replace(/\s+/g, "");
  const match = /^[A-Z]{1,8}\d[A-Z0-9]*$/.test(possibleCode) && possibleCode.length <= 16
    ? appwriteQuery("equal", "course_code", [possibleCode])
    : anyOf(["class_name", "class_name_th", "class_name_en"]
      .map((field) => appwriteQuery("contains", field, [query.toUpperCase()])));
  const result = await querySections(term, match, LOOKUP_LIMIT);
  return {
    ...term,
    query,
    sections: result.courses.map(catalogCourse),
    truncated: result.truncated,
    source: "TU Class Check course catalog for the requested term",
    note: registrationNote,
  };
}

type Account = { prefs?: Record<string, unknown> };

function studyProgress(schedule: CloudSchedule, account: Account) {
  if (parseCampusId(account.prefs?.campusId) !== RANGSIT_CAMPUS_ID) return {
    status: "unsupported-campus" as const, note: "Study Report curriculum tracking is currently supported for Rangsit Campus.",
  };
  const profile = readAcademicProfile(account);
  const program = profile.majorId ? publicCurriculumPrograms.get(profile.majorId) : null;
  if (!program || program.facultyId !== profile.facultyId) return {
    status: "choose-curriculum" as const, note: "Choose your curriculum in Study Report.",
  };
  const pathway = findCurriculumPathway(program, profile.pathwayId);
  const focus = findCurriculumFocusOption(program, profile.focusId ?? null, profile.pathwayId);
  const curriculum = {
    ...label(program), pathway: pathway && label(pathway), focus: focus && label(focus),
    curriculumYear: program.curriculumYear,
    source: curriculumSourceHref(pathway?.sourceUrl ?? program.sourceUrl),
    coverage: program.dataStatus,
  };
  if (program.pathways.length && !pathway) return {
    status: "choose-pathway" as const, curriculum, note: "Choose your pathway in Study Report.",
  };
  if (focusOptionsForProgram(program, pathway?.id ?? null).length && !focus) return {
    status: "choose-focus" as const, curriculum, note: "Choose your curriculum focus in Study Report.",
  };

  const progress = calculateGraduationProgress(
    schedule.courses, program, null, null, pathway?.id ?? null,
    readCourseProgress(account), focus?.id ?? null, readCourseGroupAssignments(account),
    [], schedule.exemptedCourses ?? [],
  );
  return { status: "configured" as const, curriculum, progress };
}

function requirementCredits(requirement: { completedCredits: number; inProgressCredits: number; plannedCredits: number }) {
  return requirement.completedCredits + requirement.inProgressCredits + requirement.plannedCredits;
}

function flattenGroups(groups: RequirementGroupProgress[]): RequirementGroupProgress[] {
  return groups.flatMap((group) => [group, ...flattenGroups(group.childGroups)]);
}

export function degreeSummary(schedule: CloudSchedule | null, account: Account) {
  if (!schedule) return { status: "no-synced-plan", note: "Sync your study plan before checking degree progress." };
  const result = studyProgress(schedule, account);
  if (result.status !== "configured") return result;
  const { progress, curriculum } = result;
  const gaps = flattenGroups(progress.courseGroups)
    .filter((group) => group.status === "missing" && group.requiredCredits !== undefined)
    .map((group) => ({ ...label(group), creditsStillToPlan: Math.max(0, group.requiredCredits! - requirementCredits(group)) }))
    .filter((group) => group.creditsStillToPlan > 0);
  const unmet = progress.requirements.filter((requirement) => requirement.status === "missing");
  const unmapped = progress.courseProgress.filter((course) => course.primaryGroupId === null);
  return {
    status: "configured",
    curriculum,
    lastSyncedAt: snapshotDate(schedule),
    credits: {
      degreeTarget: progress.totalCredits,
      completed: progress.completedCredits,
      inProgress: progress.inProgressCredits,
      planned: progress.plannedCredits,
      stillToPlan: progress.remainingCredits,
    },
    creditGapsByGroup: gaps.slice(0, 20),
    unmetRequirements: unmet.slice(0, 20).map((requirement) => ({
      ...label(requirement),
      namedCodesNotCounted: requirement.missingCourseCodes.slice(0, 12),
      requiredCourses: requirement.requiredCourses ?? null,
      requiredCredits: requirement.requiredCredits ?? null,
      countedCourses: requirement.satisfiedCourses,
      countedCredits: requirementCredits(requirement),
      moreNamedCodes: requirement.missingCourseCodes.length > 12,
    })),
    unmappedCourseCount: unmapped.length,
    truncated: gaps.length > 20 || unmet.length > 20,
    note: "Still-to-plan credits subtract completed, in-progress, and planned credits counted by the Study Report. Group requirements may overlap; these figures are not a semester credit limit or a seat quota.",
  };
}

function courseCandidates(progress: GraduationProgress, schedule: CloudSchedule) {
  const alreadyInPlan = new Set([...schedule.courses, ...(schedule.exemptedCourses ?? [])].map((course) => normalizeCourseCode(course.code)));
  const candidates = new Map<string, { code: string; priority: "required" | "option"; group: Names }>();
  function add(codes: string[], priority: "required" | "option", group: Names) {
    for (const code of codes.map(normalizeCourseCode)) {
      if (!/^[A-Z]{1,8}\d[A-Z0-9]*$/.test(code) || code.length > 16 || alreadyInPlan.has(code)) continue;
      if (!candidates.has(code) || (priority === "required" && candidates.get(code)?.priority !== "required")) {
        candidates.set(code, { code, priority, group: label(group) });
      }
    }
  }
  for (const requirement of progress.requirements) {
    if (requirement.status !== "missing") continue;
    const mandatory = requirement.type === "courses" && !requirement.exclusiveCourseGroups?.length
      && !requirement.coursePrefixes?.length
      && (requirement.requiredCourses ?? requirement.courseCodes?.length ?? 0) >= (requirement.courseCodes?.length ?? 0);
    add(requirement.missingCourseCodes, mandatory ? "required" : "option", requirement);
  }
  for (const group of flattenGroups(progress.courseGroups)) {
    if (group.status === "missing" && !group.childGroups.length && !group.targetUnconfirmed
      && (group.requiredCredits || group.requiredCourses) && group.courseCodes?.length) {
      add(group.courseCodes, "option", group);
    }
  }
  return [...candidates.values()].sort((a, b) => Number(b.priority === "required") - Number(a.priority === "required"));
}

export async function suggestCourses(
  schedule: CloudSchedule | null,
  account: Account,
  term: Term,
  slot: Slot,
  maxAdditionalCredits: number | undefined,
  beforeCatalogRead: () => Promise<void>,
) {
  if (!schedule) return { status: "no-synced-plan", note: "Sync your plan before asking for course suggestions." };
  const result = studyProgress(schedule, account);
  if (result.status !== "configured") return result;
  const candidates = courseCandidates(result.progress, schedule);
  const checked = candidates.slice(0, RECOMMENDATION_CODE_LIMIT);
  const courses = coursesInSlot(schedule, slot);
  const sameTerm = courses.filter((course) => course.academicYear === term.academicYear && course.semester === term.semester);
  const comparable = sameTerm.slice(0, TIMETABLE_LIMIT).map(shortTimings);
  const uncheckedSavedSections = courses.length - comparable.length;
  const context = {
    ...term,
    slot: selectedSlot(schedule, slot),
    lastSyncedAt: snapshotDate(schedule),
    curriculum: result.curriculum,
    maxAdditionalCredits: maxAdditionalCredits ?? null,
    checkedCourseCodes: checked.map(({ code }) => code),
    comparableSavedSections: comparable.length,
    uncheckedSavedSections,
    otherCandidateCount: candidates.length - checked.length,
  };
  if (!checked.length) return {
    ...context, status: "no-named-candidates", options: [],
    note: "The saved curriculum has no additional named options for the remaining requirements. Review any open credit groups in Study Report.",
  };

  await beforeCatalogRead();
  const catalog = await querySections(term, appwriteQuery("equal", "course_code", [...context.checkedCourseCodes].sort()), RECOMMENDATION_ROW_LIMIT);
  const options = checked.flatMap((candidate) => {
    const matching = catalog.courses.filter((course) => normalizeCourseCode(course.code) === candidate.code).map(shortTimings);
    const eligible = matching.filter((course) => {
      const credits = knownCredits(course);
      return (maxAdditionalCredits === undefined || (credits !== null && credits <= maxAdditionalCredits))
        && comparable.every((scheduled) => findConflicts([{ ...scheduled, id: "saved" }, { ...course, id: "option" }]).length === 0);
    });
    // Prefer sections with a published meeting time and fewer permission caveats.
    const section = eligible.sort((a, b) =>
      Number(parseMeetings(b).length > 0) - Number(parseMeetings(a).length > 0)
      || Number(courseNeedsQuotaCheck(a)) - Number(courseNeedsQuotaCheck(b)))[0];
    if (!section) return [];
    return [{
      ...candidate, section: catalogCourse(section),
      timetableCheck: !comparable.length ? "no-saved-sections-for-this-term"
        : uncheckedSavedSections || !parseMeetings(section).length || comparable.some((course) => !parseMeetings(course).length)
          ? "limited-to-known-times" : "no-conflict-found-in-saved-times",
    }];
  });
  return {
    ...context, status: "checked", options, catalogResultsTruncated: catalog.truncated,
    note: `Options are individual alternatives from a limited set, and may conflict with each other. Only published class and exam times can be checked. ${registrationNote}`,
  };
}
