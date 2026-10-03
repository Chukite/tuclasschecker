import "server-only";

import {
  AppwriteServerError,
  appwriteQuery,
  appwriteServerFetch,
  getAppwriteServerConfig,
  tableRowsPath,
} from "./appwrite-server";
import { parsePlanTerm, parsePlanYear, restoreCourses } from "./schedule-storage";
import type { Language, PlannedCourse } from "./types";

export type MatchedCourseInfo = {
  code: string;
  nameTh?: string;
  nameEn?: string;
  section?: string;
  studyTime?: string;
  planYear: number;
  planTerm: number;
};

export type AdminUserScheduleSummary = {
  userId: string;
  email?: string;
  name?: string;
  courseCount: number;
  activePlanYear: 1 | 2 | 3 | 4;
  activePlanTerm: 1 | 2 | 3;
  language: Language;
  createdAt: string;
  updatedAt: string;
  hasCloudSchedule?: boolean;
  matchedCourses?: MatchedCourseInfo[];
};

export type AdminUserScheduleDetail = {
  userId: string;
  email?: string;
  name?: string;
  courses: PlannedCourse[];
  activePlanYear: 1 | 2 | 3 | 4;
  activePlanTerm: 1 | 2 | 3;
  language: Language;
  createdAt: string;
  updatedAt: string;
  hasCloudSchedule: boolean;
};

type ScheduleRow = {
  $id: string;
  schedule: string;
  active_plan_year: number;
  active_plan_term: number;
  language: string;
  $createdAt: string;
  $updatedAt: string;
};

type AppwriteUser = {
  $id: string;
  name?: string;
  email?: string;
  $createdAt?: string;
  $updatedAt?: string;
};

type AppwriteUserList = {
  total: number;
  users: AppwriteUser[];
};

export async function tryFetchUser(userId: string): Promise<AppwriteUser | null> {
  const trimmed = userId.trim();
  if (!trimmed) return null;
  try {
    const user = await appwriteServerFetch<AppwriteUser>(`/users/${encodeURIComponent(trimmed)}`);
    return user?.$id ? user : null;
  } catch {
    return null;
  }
}

export async function trySearchUserByEmail(email: string): Promise<AppwriteUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  // 1. Try search query parameter
  try {
    const result = await appwriteServerFetch<AppwriteUserList>(
      `/users?search=${encodeURIComponent(normalized)}`,
    );
    if (Array.isArray(result?.users) && result.users.length > 0) {
      const match = result.users.find(
        (u) => u.email && u.email.toLowerCase() === normalized,
      );
      if (match) return match;
      return result.users[0];
    }
  } catch {
    // Continue to next attempt
  }

  // 2. Try queries[] filter
  try {
    const emailQuery = appwriteQuery("equal", "email", [normalized]);
    const result = await appwriteServerFetch<AppwriteUserList>(
      `/users?queries[]=${encodeURIComponent(emailQuery)}`,
    );
    if (Array.isArray(result?.users) && result.users.length > 0) {
      return result.users[0];
    }
  } catch {
    // Gracefully handle if queries are not supported on /users
  }

  return null;
}

export async function trySearchUserByNameOrTerm(term: string): Promise<AppwriteUser | null> {
  const query = term.trim();
  if (!query) return null;

  try {
    const result = await appwriteServerFetch<AppwriteUserList>(
      `/users?search=${encodeURIComponent(query)}`,
    );
    if (Array.isArray(result?.users) && result.users.length > 0) {
      return result.users[0];
    }
  } catch {
    // Ignore error
  }
  return null;
}

function cleanDisplayName(name?: string | null): string | undefined {
  if (!name) return undefined;
  const trimmed = name.trim();
  if (!trimmed || trimmed.toLowerCase() === "no name") return undefined;
  return trimmed;
}

export async function getAdminUserSchedule(userId: string): Promise<AdminUserScheduleDetail | null> {
  const trimmedId = userId.trim();
  if (!trimmedId) return null;

  const { scheduleTableId } = getAppwriteServerConfig();

  // Parallel fetch user profile from Auth and schedule from Database to minimize latency
  const [user, rowResult] = await Promise.all([
    tryFetchUser(trimmedId),
    appwriteServerFetch<ScheduleRow>(tableRowsPath(scheduleTableId, trimmedId)).catch((err) => {
      if (err instanceof AppwriteServerError && err.status === 404) {
        return null;
      }
      throw err;
    }),
  ]);

  if (!rowResult && !user) {
    return null;
  }

  const displayName = cleanDisplayName(user?.name);

  if (!rowResult && user) {
    return {
      userId: user.$id,
      email: user.email,
      name: displayName,
      courses: [],
      activePlanYear: 1,
      activePlanTerm: 1,
      language: "th",
      createdAt: user.$createdAt || "",
      updatedAt: user.$updatedAt || "",
      hasCloudSchedule: false,
    };
  }

  const courses = rowResult ? restoreCourses(rowResult.schedule) : [];

  return {
    userId: rowResult?.$id || user?.$id || trimmedId,
    email: user?.email,
    name: displayName,
    courses,
    activePlanYear: parsePlanYear(rowResult?.active_plan_year) ?? 1,
    activePlanTerm: parsePlanTerm(rowResult?.active_plan_term) ?? 1,
    language: rowResult?.language === "en" ? "en" : "th",
    createdAt: rowResult?.$createdAt || user?.$createdAt || "",
    updatedAt: rowResult?.$updatedAt || user?.$updatedAt || "",
    hasCloudSchedule: true,
  };
}

export async function searchAdminUserSchedule(query: string): Promise<AdminUserScheduleDetail | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // 1. Direct ID lookup first
  const directDetail = await getAdminUserSchedule(trimmed);
  if (directDetail) {
    return directDetail;
  }

  // 2. If not found by direct ID and input looks like an email
  if (trimmed.includes("@")) {
    const user = await trySearchUserByEmail(trimmed);
    if (user) {
      return getAdminUserSchedule(user.$id);
    }
  } else {
    // 3. Try name or text search across users
    const user = await trySearchUserByNameOrTerm(trimmed);
    if (user) {
      return getAdminUserSchedule(user.$id);
    }
  }

  return null;
}

export const COURSE_CODE_REGEX = /^[A-Za-z]{2,5}\s*\d{2,4}[A-Za-z]?$/;

export async function findAdminSchedulesByCourse(
  courseCode: string,
  limit = 200,
): Promise<AdminUserScheduleSummary[]> {
  const cleanTarget = courseCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!cleanTarget) return [];

  const { scheduleTableId } = getAppwriteServerConfig();

  let rows: ScheduleRow[] = [];
  try {
    const query = appwriteQuery("contains", "schedule", [cleanTarget]);
    const limitQuery = appwriteQuery("limit", undefined, [limit]);
    const url = `${tableRowsPath(scheduleTableId)}?queries[]=${encodeURIComponent(query)}&queries[]=${encodeURIComponent(limitQuery)}`;
    const result = await appwriteServerFetch<{ rows: ScheduleRow[]; total: number }>(url);
    if (Array.isArray(result?.rows)) {
      rows = result.rows;
    }
  } catch {
    // If Appwrite contains query is unsupported on this column, fallback to listing rows
    try {
      const limitQuery = appwriteQuery("limit", undefined, [500]);
      const url = `${tableRowsPath(scheduleTableId)}?queries[]=${encodeURIComponent(limitQuery)}`;
      const result = await appwriteServerFetch<{ rows: ScheduleRow[]; total: number }>(url);
      if (Array.isArray(result?.rows)) {
        rows = result.rows;
      }
    } catch {
      rows = [];
    }
  }

  const matchingList: Array<{
    row: ScheduleRow;
    matchedCourses: MatchedCourseInfo[];
    allCourses: PlannedCourse[];
  }> = [];

  for (const row of rows) {
    if (!row.schedule || typeof row.schedule !== "string") continue;
    const cleanSchedule = row.schedule.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!cleanSchedule.includes(cleanTarget)) continue;

    try {
      const allCourses = restoreCourses(row.schedule);
      const matched = allCourses.filter((c) => {
        if (!c.code) return false;
        const cleanCode = c.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
        return cleanCode === cleanTarget;
      });

      if (matched.length > 0) {
        matchingList.push({
          row,
          matchedCourses: matched.map((c) => ({
            code: c.code,
            nameTh: c.nameTh,
            nameEn: c.nameEn,
            section: c.section,
            studyTime: c.studyTime,
            planYear: c.planYear,
            planTerm: c.planTerm,
          })),
          allCourses,
        });
      }
    } catch {
      // Ignore unparseable schedules
    }
  }

  if (matchingList.length === 0) {
    return [];
  }

  // Enrich with user Auth profiles in parallel
  const summaries = await Promise.all(
    matchingList.map(async ({ row, matchedCourses, allCourses }) => {
      const user = await tryFetchUser(row.$id);
      const summary: AdminUserScheduleSummary = {
        userId: row.$id,
        email: user?.email,
        name: cleanDisplayName(user?.name),
        courseCount: allCourses.length,
        activePlanYear: parsePlanYear(row.active_plan_year) ?? 1,
        activePlanTerm: parsePlanTerm(row.active_plan_term) ?? 1,
        language: (row.language === "en" ? "en" : "th") as Language,
        createdAt: row.$createdAt || "",
        updatedAt: row.$updatedAt || "",
        hasCloudSchedule: true,
        matchedCourses,
      };
      return summary;
    }),
  );

  return summaries;
}

const RECENT_SCHEDULES_DEFAULT_LIMIT = 50;
const RECENT_SCHEDULES_MAX_LIMIT = 100;

async function listRecentAdminUserSchedules(limit?: number): Promise<{
  schedules: AdminUserScheduleSummary[];
  total: number;
}> {
  const { scheduleTableId } = getAppwriteServerConfig();
  const normalizedLimit = Number.isFinite(limit)
    ? Math.min(RECENT_SCHEDULES_MAX_LIMIT, Math.max(1, Math.floor(limit!)))
    : RECENT_SCHEDULES_DEFAULT_LIMIT;
  const orderQuery = appwriteQuery("orderDesc", "$updatedAt");
  const limitQuery = appwriteQuery("limit", undefined, [normalizedLimit]);
  const url = `${tableRowsPath(scheduleTableId)}?queries[]=${encodeURIComponent(orderQuery)}&queries[]=${encodeURIComponent(limitQuery)}`;
  const result = await appwriteServerFetch<{ rows?: ScheduleRow[]; total?: number }>(url);
  const rows = Array.isArray(result?.rows) ? result.rows : [];

  const schedules = await Promise.all(
    rows
      .filter((row) => Boolean(row?.$id) && typeof row.schedule === "string")
      .map(async (row) => {
        let courses: PlannedCourse[] = [];
        try {
          courses = restoreCourses(row.schedule);
        } catch {
          // Keep the saved row visible even if its course payload is malformed.
        }
        const user = await tryFetchUser(row.$id);
        return {
          userId: row.$id,
          email: user?.email,
          name: cleanDisplayName(user?.name),
          courseCount: courses.length,
          activePlanYear: parsePlanYear(row.active_plan_year) ?? 1,
          activePlanTerm: parsePlanTerm(row.active_plan_term) ?? 1,
          language: (row.language === "en" ? "en" : "th") as Language,
          createdAt: row.$createdAt || "",
          updatedAt: row.$updatedAt || "",
          hasCloudSchedule: true,
        } satisfies AdminUserScheduleSummary;
      }),
  );

  return { schedules, total: typeof result?.total === "number" ? result.total : schedules.length };
}

export async function listAdminUserSchedules(options: {
  search?: string;
  course?: string;
  searchType?: "auto" | "course" | "user";
  limit?: number;
  recent?: boolean;
} = {}): Promise<{ schedules: AdminUserScheduleSummary[]; total: number }> {
  const search = options.search?.trim();
  const course = options.course?.trim();
  const searchType = options.searchType || "auto";

  // Explicit course code search
  if (course || searchType === "course") {
    const targetCourse = course || search || "";
    if (!targetCourse) return { schedules: [], total: 0 };
    const schedules = await findAdminSchedulesByCourse(targetCourse, options.limit);
    return { schedules, total: schedules.length };
  }

  if (options.recent && !search) {
    return listRecentAdminUserSchedules(options.limit);
  }

  // Keep unspecified lookups cheap. The admin console opts in to a bounded
  // recent list when the User schedules section is opened.
  if (!search) {
    return { schedules: [], total: 0 };
  }

  // Explicit user search
  if (searchType === "user") {
    const detail = await searchAdminUserSchedule(search);
    if (!detail) return { schedules: [], total: 0 };
    return {
      schedules: [
        {
          userId: detail.userId,
          email: detail.email,
          name: detail.name,
          courseCount: detail.courses.length,
          activePlanYear: detail.activePlanYear,
          activePlanTerm: detail.activePlanTerm,
          language: detail.language,
          createdAt: detail.createdAt,
          updatedAt: detail.updatedAt,
          hasCloudSchedule: detail.hasCloudSchedule,
        },
      ],
      total: 1,
    };
  }

  // Smart / Auto search:
  // 1. If it matches course code pattern (e.g. SA110, TU100, CS101, MA111)
  if (COURSE_CODE_REGEX.test(search)) {
    const courseSchedules = await findAdminSchedulesByCourse(search, options.limit);
    if (courseSchedules.length > 0) {
      return { schedules: courseSchedules, total: courseSchedules.length };
    }
  }

  // 2. Try looking up user by ID or email
  const detail = await searchAdminUserSchedule(search);
  if (detail) {
    return {
      schedules: [
        {
          userId: detail.userId,
          email: detail.email,
          name: detail.name,
          courseCount: detail.courses.length,
          activePlanYear: detail.activePlanYear,
          activePlanTerm: detail.activePlanTerm,
          language: detail.language,
          createdAt: detail.createdAt,
          updatedAt: detail.updatedAt,
          hasCloudSchedule: detail.hasCloudSchedule,
        },
      ],
      total: 1,
    };
  }

  // 3. Fallback: if not found as user and doesn't contain '@', try course search
  if (!search.includes("@") && search.length >= 2 && search.length <= 12) {
    const courseSchedules = await findAdminSchedulesByCourse(search, options.limit);
    if (courseSchedules.length > 0) {
      return { schedules: courseSchedules, total: courseSchedules.length };
    }
  }

  return { schedules: [], total: 0 };
}
