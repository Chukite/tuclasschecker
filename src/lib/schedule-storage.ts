import type { Course, Language, PlannedCourse } from "./types";
import { preserveLocalSchedule } from "./schedule-recovery";

type StoredPlannedCourse = Course & {
  planYear?: unknown;
  planTerm?: unknown;
  exempted?: unknown;
};

type StorageName = "schedule" | "language" | "plan-year" | "plan-term" | "local-updated-at" | "cloud-updated-at";

const ACTIVE_OWNER_KEY = "tu-class-check:active-owner";

export type LocalScheduleSnapshot = {
  courses: PlannedCourse[];
  payloadExtras?: Record<string, unknown>;
  activePlanYear: PlannedCourse["planYear"];
  activePlanTerm: PlannedCourse["planTerm"];
  language: Language;
  updatedAt: number;
};

export function parsePlanYear(value: unknown): PlannedCourse["planYear"] | null {
  const year = Number(value);
  return [1, 2, 3, 4].includes(year) ? year as PlannedCourse["planYear"] : null;
}

export function parsePlanTerm(value: unknown): PlannedCourse["planTerm"] | null {
  const term = Number(value);
  return [1, 2, 3].includes(term) ? term as PlannedCourse["planTerm"] : null;
}

export function parseStoredSchedule(value: string | null) {
  if (!value) return { courses: [] as StoredPlannedCourse[], payloadExtras: {} as Record<string, unknown> };
  const parsed: unknown = JSON.parse(value);
  if (Array.isArray(parsed)) return { courses: parsed as StoredPlannedCourse[], payloadExtras: {} as Record<string, unknown> };
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { courses?: unknown }).courses)) {
    const { courses, ...payloadExtras } = parsed as { courses: StoredPlannedCourse[]; [key: string]: unknown };
    return { courses, payloadExtras };
  }
  throw new Error("Saved schedule format is not supported by this version. Cloud sync is paused.");
}

export function restoreCourses(value: string | null): PlannedCourse[] {
  const { courses: savedCourses } = parseStoredSchedule(value);

  return savedCourses
    .filter((course): course is StoredPlannedCourse =>
      typeof course === "object" && course !== null && (course as StoredPlannedCourse).exempted !== true,
    )
    .map((course) => ({
      ...course,
      planYear: parsePlanYear(course.planYear) ?? 1,
      // Older saved schedules could place a class in a different term from the
      // one supplied by REG. Keep the class, but move it to its real term.
      planTerm: parsePlanTerm(course.semester) ?? parsePlanTerm(course.planTerm) ?? 1,
    }));
}

export function scopedStorageKey(name: StorageName, userId?: string) {
  return `tu-class-check:${name}:${userId ? `user:${encodeURIComponent(userId)}` : "guest"}`;
}

export function readLocalSchedule(userId?: string, allowLegacyGuestFallback = false): LocalScheduleSnapshot {
  const scheduleValue = localStorage.getItem(scopedStorageKey("schedule", userId))
    ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:schedule") : null);
  let courses: PlannedCourse[] = [];
  let payloadExtras: Record<string, unknown> = {};

  try {
    courses = restoreCourses(scheduleValue);
    payloadExtras = parseStoredSchedule(scheduleValue).payloadExtras;
  } catch {
    // Treat an unreadable entry as empty without affecting any other owner.
  }

  const storedLanguage = localStorage.getItem(scopedStorageKey("language", userId))
    ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:language") : null);
  const storedPlanYear = parsePlanYear(
    localStorage.getItem(scopedStorageKey("plan-year", userId))
      ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:plan-year") : null),
  );
  const activePlanYear = storedPlanYear ?? courses[0]?.planYear ?? 1;
  const storedPlanTerm = parsePlanTerm(
    localStorage.getItem(scopedStorageKey("plan-term", userId))
      ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:plan-term") : null),
  );

  return {
    courses,
    payloadExtras,
    activePlanYear,
    activePlanTerm: storedPlanTerm
      ?? courses.find((course) => course.planYear === activePlanYear)?.planTerm
      ?? 1,
    language: storedLanguage === "en" ? "en" : "th",
    updatedAt: Number(localStorage.getItem(scopedStorageKey("local-updated-at", userId))) || 0,
  };
}

export function writeLocalSchedule(
  userId: string | undefined,
  snapshot: Omit<LocalScheduleSnapshot, "updatedAt">,
  updatedAt = Date.now(),
) {
  const previousValue = localStorage.getItem(scopedStorageKey("schedule", userId));
  const payloadExtras = snapshot.payloadExtras ?? parseStoredSchedule(previousValue).payloadExtras;
  const scheduleValue = JSON.stringify(Object.keys(payloadExtras).length
    ? { ...payloadExtras, courses: snapshot.courses } : snapshot.courses);
  preserveLocalSchedule(userId, scheduleValue);
  localStorage.setItem(scopedStorageKey("schedule", userId), scheduleValue);
  localStorage.setItem(scopedStorageKey("language", userId), snapshot.language);
  localStorage.setItem(scopedStorageKey("plan-year", userId), String(snapshot.activePlanYear));
  localStorage.setItem(scopedStorageKey("plan-term", userId), String(snapshot.activePlanTerm));
  localStorage.setItem(scopedStorageKey("local-updated-at", userId), String(updatedAt));
}

export function readActiveLocalOwner() {
  const owner = localStorage.getItem(ACTIVE_OWNER_KEY);
  return owner?.trim() || undefined;
}

export function setActiveLocalOwner(userId?: string) {
  if (userId) localStorage.setItem(ACTIVE_OWNER_KEY, userId);
  else localStorage.removeItem(ACTIVE_OWNER_KEY);
}

export function writeCloudUpdatedAt(userId: string, updatedAt: number) {
  localStorage.setItem(scopedStorageKey("cloud-updated-at", userId), String(updatedAt));
}
