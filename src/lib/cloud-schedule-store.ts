import "server-only";
import { AppwriteServerError, appwriteServerFetch, getAppwriteServerConfig, tableRowsPath } from "./appwrite-server";
import { RequestSecurityError } from "./request-security";
import { restoreSchedule, parsePlanTerm, parsePlanYear } from "./schedule-storage";
import type { CloudSchedule } from "./appwrite";
import type { Course, PlannedCourse } from "./types";

type ScheduleRow = { $id: string; $updatedAt: string; $permissions?: string[]; schedule: string; active_plan_year: number; active_plan_term: number; language: string };
type ScheduleAccess = "private" | "legacy-development";
type StoredCloudSchedule = {
  schedule: CloudSchedule;
  payloadExtras: Record<string, unknown>;
};
const MAX_COURSES = 1_000;
const textFields = ["code", "nameTh", "nameEn", "section", "credits", "studyTime", "testTime", "campus", "levelName", "revisionCode", "status", "statusDescription", "classSet", "classSetDescription", "instructor", "program", "versionYear", "quotaFlag", "courseDetails", "note"] as const;
const numericFields = ["academicYear", "semester", "campusId", "reserve", "feeAdjustment", "capacity", "enrolled", "available"] as const;
let boundaryCheckedUntil = 0;
let boundaryKey = "";
let boundaryAccess: ScheduleAccess = "private";

/** The Vercel development rollout can retain the shared database's owner ACLs. */
async function scheduleTableAccess(): Promise<ScheduleAccess> {
  const config = getAppwriteServerConfig();
  const legacyDevelopment = process.env.NODE_ENV === "development"
    || (process.env.VERCEL === "1" && process.env.APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY === "true");
  const key = `${process.env.NODE_ENV}:${legacyDevelopment}:${config.endpoint}:${config.projectId}:${config.databaseId}:${config.scheduleTableId}`;
  if (boundaryKey === key && boundaryCheckedUntil > Date.now()) return boundaryAccess;
  const tablePath = tableRowsPath(config.scheduleTableId).replace(/\/rows$/, "");
  const table = await appwriteServerFetch<{ $permissions: string[]; rowSecurity: boolean }>(tablePath);
  const permissions = table.$permissions;
  if (Array.isArray(permissions) && permissions.length === 0 && table.rowSecurity === false) {
    boundaryAccess = "private";
  } else if (legacyDevelopment && table.rowSecurity === true
    && Array.isArray(permissions) && permissions.every((permission) => permission === 'create("users")')) {
    boundaryAccess = "legacy-development";
  } else {
    throw new RequestSecurityError(503);
  }
  boundaryKey = key;
  boundaryCheckedUntil = Date.now() + 30_000;
  return boundaryAccess;
}

function ownerPermissions(userId: string) {
  return ["read", "update", "delete"].map((action) => `${action}(${JSON.stringify(`user:${userId}`)})`);
}

function requireLegacyOwner(row: ScheduleRow, userId: string) {
  const allowed = ownerPermissions(userId);
  // A predictable row ID alone is not proof of ownership in the old table.
  if (row.$id !== userId || !Array.isArray(row.$permissions)
    || !row.$permissions.includes(allowed[0]) || !row.$permissions.every((permission) => allowed.includes(permission))) {
    throw new RequestSecurityError(503);
  }
}

function courses(value: unknown, planned: boolean) {
  if (!Array.isArray(value) || value.length > MAX_COURSES) throw new RequestSecurityError(400);
  return value.map((entry): Course | PlannedCourse => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new RequestSecurityError(400);
    const raw = entry as Record<string, unknown>;
    if (typeof raw.id !== "string" || !raw.id || raw.id.length > 64) throw new RequestSecurityError(400);
    const result: Record<string, unknown> = { id: raw.id };
    for (const key of textFields) {
      if (raw[key] !== undefined && (typeof raw[key] !== "string" || (raw[key] as string).length > 8_192)) throw new RequestSecurityError(400);
      result[key] = raw[key] ?? "";
    }
    for (const key of numericFields) {
      if (raw[key] !== undefined && (typeof raw[key] !== "number" || !Number.isFinite(raw[key]))) throw new RequestSecurityError(400);
      result[key] = raw[key] ?? 0;
    }
    if (planned) {
      const year = parsePlanYear(raw.planYear);
      const term = parsePlanTerm(raw.planTerm);
      if (!year || !term) throw new RequestSecurityError(400);
      result.planYear = year;
      result.planTerm = term;
      if (["completed", "in-progress", "planned"].includes(String(raw.progressStatus))) result.progressStatus = raw.progressStatus;
    }
    return result as Course | PlannedCourse;
  });
}

export function validateCloudSchedule(input: unknown): Omit<CloudSchedule, "updatedAt"> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new RequestSecurityError(400);
  const raw = input as Record<string, unknown>;
  const year = parsePlanYear(raw.activePlanYear);
  const term = parsePlanTerm(raw.activePlanTerm);
  if (!year || !term || !["th", "en"].includes(String(raw.language))) throw new RequestSecurityError(400);
  return {
    courses: courses(raw.courses, true) as PlannedCourse[],
    ...(raw.exemptedCourses === undefined ? {} : { exemptedCourses: courses(raw.exemptedCourses, false) as Course[] }),
    activePlanYear: year, activePlanTerm: term, language: raw.language as "th" | "en",
  };
}

async function readRow(userId: string) {
  const access = await scheduleTableAccess();
  try {
    const row = await appwriteServerFetch<ScheduleRow>(tableRowsPath(getAppwriteServerConfig().scheduleTableId, userId));
    if (access === "legacy-development") requireLegacyOwner(row, userId);
    return { row, access };
  }
  catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404 && ["row_not_found", "document_not_found"].includes(error.type)) return { row: null, access };
    throw error;
  }
}

function scheduleFromRow(row: ScheduleRow): StoredCloudSchedule {
  try {
    const restored = restoreSchedule(row.schedule);
    return {
      schedule: {
        ...validateCloudSchedule({ ...restored, activePlanYear: parsePlanYear(row.active_plan_year) ?? 1,
          activePlanTerm: parsePlanTerm(row.active_plan_term) ?? 1, language: row.language === "en" ? "en" : "th" }),
        updatedAt: Date.parse(row.$updatedAt),
      },
      payloadExtras: restored.payloadExtras,
    };
  } catch { throw new RequestSecurityError(503); }
}

export async function readUserSchedule(userId: string) {
  const { row } = await readRow(userId);
  // Keep arbitrary stored metadata server-side; only the validated schedule is
  // returned through the API to browser clients.
  return row ? scheduleFromRow(row).schedule : null;
}

export async function writeUserSchedule(userId: string, input: unknown) {
  const incoming = validateCloudSchedule(input);
  // A missing row is different from a missing table or an unreadable saved format.
  const { row: existing, access } = await readRow(userId);
  const previous = existing ? scheduleFromRow(existing) : null;
  const exempted = incoming.exemptedCourses ?? previous?.schedule.exemptedCourses ?? [];
  const payloadExtras = previous?.payloadExtras ?? {};
  const schedule = Object.keys(payloadExtras).length || exempted.length > 0
    ? { ...payloadExtras, courses: incoming.courses, ...(exempted.length > 0 ? { exemptedCourses: exempted } : {}) }
    : incoming.courses;
  const row = await appwriteServerFetch<Pick<ScheduleRow, "$id" | "$updatedAt">>(tableRowsPath(getAppwriteServerConfig().scheduleTableId, userId), {
    method: "PUT", body: { permissions: access === "legacy-development" ? ownerPermissions(userId) : [], data: {
      schedule: JSON.stringify(schedule),
      active_plan_year: incoming.activePlanYear, active_plan_term: incoming.activePlanTerm, language: incoming.language,
    } },
  });
  return { $id: row.$id, $updatedAt: row.$updatedAt };
}

export function resetScheduleBoundaryForTests() {
  if (process.env.NODE_ENV === "test") { boundaryCheckedUntil = 0; boundaryKey = ""; }
}
