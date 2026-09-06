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

type ScheduleRowList = {
  total: number;
  rows: ScheduleRow[];
};

type AppwriteUser = {
  $id: string;
  name?: string;
  email?: string;
};

type AppwriteUserList = {
  total: number;
  users: AppwriteUser[];
};

async function tryFetchUserMap(): Promise<Map<string, AppwriteUser>> {
  const map = new Map<string, AppwriteUser>();
  try {
    const limitQuery = appwriteQuery("limit", undefined, [100]);
    const result = await appwriteServerFetch<AppwriteUserList>(
      `/users?queries[]=${encodeURIComponent(limitQuery)}`,
    );
    if (Array.isArray(result?.users)) {
      for (const user of result.users) {
        if (user?.$id) map.set(user.$id, user);
      }
    }
  } catch {
    // If Appwrite API key lacks user read permissions, proceed gracefully without user profiles
  }
  return map;
}

async function tryFetchUser(userId: string): Promise<AppwriteUser | null> {
  try {
    const user = await appwriteServerFetch<AppwriteUser>(`/users/${encodeURIComponent(userId)}`);
    return user?.$id ? user : null;
  } catch {
    return null;
  }
}

async function trySearchUserByEmail(email: string): Promise<AppwriteUser | null> {
  try {
    const emailQuery = appwriteQuery("equal", "email", [email.trim().toLowerCase()]);
    const result = await appwriteServerFetch<AppwriteUserList>(
      `/users?queries[]=${encodeURIComponent(emailQuery)}`,
    );
    if (Array.isArray(result?.users) && result.users.length > 0) {
      return result.users[0];
    }
  } catch {
    // Gracefully handle lack of user search permissions
  }
  return null;
}

export async function listAdminUserSchedules(options: {
  search?: string;
  limit?: number;
} = {}): Promise<{ schedules: AdminUserScheduleSummary[]; total: number }> {
  const { scheduleTableId } = getAppwriteServerConfig();
  const limit = Math.max(1, Math.min(options.limit ?? 50, 100));

  const queries = [
    appwriteQuery("orderDesc", "$updatedAt"),
    appwriteQuery("limit", undefined, [limit]),
  ];

  const queryUrl = new URL(`https://local.invalid${tableRowsPath(scheduleTableId)}`);
  for (const query of queries) {
    queryUrl.searchParams.append("queries[]", query);
  }

  const [rowResult, userMap] = await Promise.all([
    appwriteServerFetch<ScheduleRowList>(`${queryUrl.pathname}${queryUrl.search}`).catch((err) => {
      // If table is empty or error occurs
      if (err instanceof AppwriteServerError && err.status === 404) {
        return { total: 0, rows: [] };
      }
      throw err;
    }),
    tryFetchUserMap(),
  ]);

  const rows = Array.isArray(rowResult.rows) ? rowResult.rows : [];

  let summaries: AdminUserScheduleSummary[] = rows.map((row) => {
    let courseCount = 0;
    try {
      const courses = restoreCourses(row.schedule);
      courseCount = courses.length;
    } catch {
      courseCount = 0;
    }

    const user = userMap.get(row.$id);

    return {
      userId: row.$id,
      email: user?.email,
      name: user?.name,
      courseCount,
      activePlanYear: parsePlanYear(row.active_plan_year) ?? 1,
      activePlanTerm: parsePlanTerm(row.active_plan_term) ?? 1,
      language: row.language === "en" ? "en" : "th",
      createdAt: row.$createdAt,
      updatedAt: row.$updatedAt,
    };
  });

  const search = options.search?.trim().toLowerCase();
  if (search) {
    summaries = summaries.filter((item) => {
      return (
        item.userId.toLowerCase().includes(search) ||
        Boolean(item.email && item.email.toLowerCase().includes(search)) ||
        Boolean(item.name && item.name.toLowerCase().includes(search))
      );
    });

    // If search term wasn't found in listed rows, check if it matches an exact email or userId directly
    if (summaries.length === 0) {
      if (search.includes("@")) {
        const foundUser = await trySearchUserByEmail(search);
        if (foundUser) {
          const detail = await getAdminUserSchedule(foundUser.$id);
          if (detail) {
            summaries.push({
              userId: detail.userId,
              email: detail.email,
              name: detail.name,
              courseCount: detail.courses.length,
              activePlanYear: detail.activePlanYear,
              activePlanTerm: detail.activePlanTerm,
              language: detail.language,
              createdAt: detail.createdAt,
              updatedAt: detail.updatedAt,
            });
          }
        }
      } else {
        const directDetail = await getAdminUserSchedule(search);
        if (directDetail) {
          summaries.push({
            userId: directDetail.userId,
            email: directDetail.email,
            name: directDetail.name,
            courseCount: directDetail.courses.length,
            activePlanYear: directDetail.activePlanYear,
            activePlanTerm: directDetail.activePlanTerm,
            language: directDetail.language,
            createdAt: directDetail.createdAt,
            updatedAt: directDetail.updatedAt,
          });
        }
      }
    }
  }

  return {
    schedules: summaries,
    total: summaries.length,
  };
}

export async function getAdminUserSchedule(userId: string): Promise<AdminUserScheduleDetail | null> {
  const { scheduleTableId } = getAppwriteServerConfig();
  const trimmedId = userId.trim();
  if (!trimmedId) return null;

  let row: ScheduleRow | null = null;
  try {
    row = await appwriteServerFetch<ScheduleRow>(tableRowsPath(scheduleTableId, trimmedId));
  } catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404) {
      row = null;
    } else {
      throw error;
    }
  }

  const user = await tryFetchUser(trimmedId);

  if (!row) {
    if (user) {
      return {
        userId: user.$id,
        email: user.email,
        name: user.name,
        courses: [],
        activePlanYear: 1,
        activePlanTerm: 1,
        language: "th",
        createdAt: "",
        updatedAt: "",
        hasCloudSchedule: false,
      };
    }
    return null;
  }

  const courses = restoreCourses(row.schedule);

  return {
    userId: row.$id,
    email: user?.email,
    name: user?.name,
    courses,
    activePlanYear: parsePlanYear(row.active_plan_year) ?? 1,
    activePlanTerm: parsePlanTerm(row.active_plan_term) ?? 1,
    language: row.language === "en" ? "en" : "th",
    createdAt: row.$createdAt,
    updatedAt: row.$updatedAt,
    hasCloudSchedule: true,
  };
}
