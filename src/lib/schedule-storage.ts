import { MAX_STUDY_PLAN_YEARS, type Course, type ExemptedCourse, type Language, type PlannedCourse } from "./types";
import { preserveLocalSchedule } from "./schedule-recovery";

type StoredCourse = Course & {
  planYear?: unknown;
  planTerm?: unknown;
  exempted?: unknown;
};

type StorageName = "schedule" | "language" | "plan-year" | "plan-term" | "local-updated-at" | "cloud-updated-at";

const ACTIVE_OWNER_KEY = "tu-class-check:active-owner";

export type LocalScheduleSnapshot = {
  courses: PlannedCourse[];
  exemptedCourses?: ExemptedCourse[];
  payloadExtras?: Record<string, unknown>;
  activePlanYear: PlannedCourse["planYear"];
  activePlanTerm: PlannedCourse["planTerm"];
  language: Language;
  updatedAt: number;
};

export function parsePlanYear(value: unknown): PlannedCourse["planYear"] | null {
  const year = Number(value);
  return Number.isInteger(year) && year >= 1 && year <= MAX_STUDY_PLAN_YEARS ? year : null;
}

export function parsePlanTerm(value: unknown): PlannedCourse["planTerm"] | null {
  const term = Number(value);
  return [1, 2, 3].includes(term) ? term as PlannedCourse["planTerm"] : null;
}

function storedCourses(value: unknown): StoredCourse[] {
  return Array.isArray(value)
    ? value.filter((course): course is StoredCourse => typeof course === "object" && course !== null)
    : [];
}

function uniquePlannedCourses(courses: PlannedCourse[]) {
  return Array.from(new Map(
    courses.map((course) => [`${course.planYear}:${course.planTerm}:${course.code || course.id}`, course]),
  ).values());
}

export type RestoredSchedule = {
  courses: PlannedCourse[];
  exemptedCourses: ExemptedCourse[];
  payloadExtras: Record<string, unknown>;
};

const emptySchedule = (): RestoredSchedule => ({ courses: [], exemptedCourses: [], payloadExtras: {} });

export function restoreSchedule(value: string | null): RestoredSchedule {
  if (!value) return emptySchedule();
  const parsed: unknown = JSON.parse(value);
  const isLegacyArray = Array.isArray(parsed);
  const record = typeof parsed === "object" && parsed !== null && !isLegacyArray
    ? parsed as Record<string, unknown>
    : null;
  if (!isLegacyArray && (!record || !Array.isArray(record.courses))) {
    throw new Error("Saved schedule format is not supported by this version. Cloud sync is paused.");
  }
  const payloadExtras = { ...(record ?? {}) };
  delete payloadExtras.courses;
  delete payloadExtras.exemptedCourses;
  const savedCourses = storedCourses(isLegacyArray ? parsed : record?.courses);
  const savedExemptions = [
    ...storedCourses(record?.exemptedCourses),
    ...savedCourses.filter((course) => course.exempted === true),
  ];
  const plannedCourses = savedCourses.filter((course) => course.exempted !== true);

  return {
    courses: uniquePlannedCourses(plannedCourses.map((course) => {
      const plannedCourse = { ...course };
      delete plannedCourse.exempted;
      return {
        ...plannedCourse,
        planYear: parsePlanYear(course.planYear) ?? 1,
        // Older saved schedules could place a class in a different term from the
        // one supplied by REG. Keep the class, but move it to its real term.
        planTerm: parsePlanTerm(course.semester) ?? parsePlanTerm(course.planTerm) ?? 1,
      };
    })),
    exemptedCourses: savedExemptions.map((course) => {
      const exemptedCourse = { ...course };
      delete exemptedCourse.planYear;
      delete exemptedCourse.planTerm;
      delete exemptedCourse.exempted;
      return exemptedCourse as ExemptedCourse;
    }),
    payloadExtras: isLegacyArray ? {} : payloadExtras,
  };
}

export function restoreCourses(value: string | null): PlannedCourse[] {
  return restoreSchedule(value).courses;
}

export function scopedStorageKey(name: StorageName, userId?: string) {
  return `tu-class-check:${name}:${userId ? `user:${encodeURIComponent(userId)}` : "guest"}`;
}

export function readLocalSchedule(userId?: string, allowLegacyGuestFallback = false): LocalScheduleSnapshot {
  const scheduleValue = localStorage.getItem(scopedStorageKey("schedule", userId))
    ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:schedule") : null);
  let restored = emptySchedule();

  try {
    restored = restoreSchedule(scheduleValue);
  } catch {
    // Treat an unreadable entry as empty without affecting any other owner.
  }

  const storedLanguage = localStorage.getItem(scopedStorageKey("language", userId))
    ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:language") : null);
  const storedPlanYear = parsePlanYear(
    localStorage.getItem(scopedStorageKey("plan-year", userId))
      ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:plan-year") : null),
  );
  const activePlanYear = storedPlanYear ?? restored.courses[0]?.planYear ?? 1;
  const storedPlanTerm = parsePlanTerm(
    localStorage.getItem(scopedStorageKey("plan-term", userId))
      ?? (allowLegacyGuestFallback ? localStorage.getItem("tu-class-check:plan-term") : null),
  );

  return {
    courses: restored.courses,
    exemptedCourses: restored.exemptedCourses,
    payloadExtras: restored.payloadExtras,
    activePlanYear,
    activePlanTerm: storedPlanTerm
      ?? restored.courses.find((course) => course.planYear === activePlanYear)?.planTerm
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
  const previous = restoreSchedule(previousValue);
  const exemptedCourses = snapshot.exemptedCourses ?? previous.exemptedCourses;
  const payloadExtras = snapshot.payloadExtras ?? previous.payloadExtras;
  const scheduleValue = JSON.stringify(Object.keys(payloadExtras).length || exemptedCourses.length > 0
    ? { ...payloadExtras, courses: snapshot.courses, ...(exemptedCourses.length > 0 ? { exemptedCourses } : {}) }
    : snapshot.courses);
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
