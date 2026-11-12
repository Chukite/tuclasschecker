import { normalizeCourseCode, normalizeCourseGroupAssignmentKey } from "./course-code";
import type { AcademicProfile, CourseGroupAssignments } from "./curriculum";
import { MAX_STUDY_PLAN_YEARS, type CourseProgressStatus } from "./types";

// The Appwrite API stores user preferences as JSON. Read only known values.
type PreferenceOwner = { prefs?: Record<string, unknown> } | null;

function isStudyYearPreference(value: unknown): value is AcademicProfile["currentPlanYear"] {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_STUDY_PLAN_YEARS;
}

function isStudyTermPreference(value: unknown): value is AcademicProfile["currentPlanTerm"] {
  return value === 1 || value === 2 || value === 3;
}

export function isCourseProgressStatusPreference(value: unknown): value is CourseProgressStatus {
  return value === "completed" || value === "in-progress" || value === "planned";
}

export function readAcademicProfile(user: PreferenceOwner): AcademicProfile {
  const facultyId = typeof user?.prefs?.facultyId === "string" && user.prefs.facultyId.trim()
    ? user.prefs.facultyId
    : null;
  const majorId = typeof user?.prefs?.majorId === "string" && user.prefs.majorId.trim()
    ? user.prefs.majorId
    : null;
  const pathwayId = typeof user?.prefs?.pathwayId === "string" && user.prefs.pathwayId.trim()
    ? user.prefs.pathwayId
    : null;
  const focusId = typeof user?.prefs?.focusId === "string" && user.prefs.focusId.trim()
    ? user.prefs.focusId
    : null;
  return {
    facultyId,
    majorId,
    pathwayId,
    focusId,
    currentPlanYear: isStudyYearPreference(user?.prefs?.currentPlanYear) ? user.prefs.currentPlanYear : 1,
    currentPlanTerm: isStudyTermPreference(user?.prefs?.currentPlanTerm) ? user.prefs.currentPlanTerm : 1,
  };
}

export function readCourseProgress(user: PreferenceOwner): Record<string, CourseProgressStatus> {
  const raw = user?.prefs?.courseProgress;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  return Object.entries(raw).reduce<Record<string, CourseProgressStatus>>((result, [code, status]) => {
    const normalizedCode = normalizeCourseCode(code);
    if (normalizedCode && isCourseProgressStatusPreference(status)) result[normalizedCode] = status;
    return result;
  }, {});
}

export function readCourseGroupAssignments(user: PreferenceOwner): CourseGroupAssignments {
  const raw = user?.prefs?.courseGroupAssignments;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  return Object.entries(raw).reduce<CourseGroupAssignments>((result, [code, groupId]) => {
    const assignmentKey = normalizeCourseGroupAssignmentKey(code);
    if (assignmentKey && typeof groupId === "string" && groupId.trim()) {
      result[assignmentKey] = groupId.trim();
    }
    return result;
  }, {});
}
