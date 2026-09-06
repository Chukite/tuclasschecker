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

export async function listAdminUserSchedules(options: {
  search?: string;
  limit?: number;
} = {}): Promise<{ schedules: AdminUserScheduleSummary[]; total: number }> {
  const search = options.search?.trim();

  // On-demand search only to save database read costs!
  // If no search query is provided, return empty list without querying the database table.
  if (!search) {
    return { schedules: [], total: 0 };
  }

  const detail = await searchAdminUserSchedule(search);
  if (!detail) {
    return { schedules: [], total: 0 };
  }

  const summary: AdminUserScheduleSummary = {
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
  };

  return {
    schedules: [summary],
    total: 1,
  };
}
