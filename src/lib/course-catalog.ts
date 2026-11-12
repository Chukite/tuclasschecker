import "server-only";
import type { Course } from "./types";

export type AppwriteRow = Record<string, unknown> & { $id: string };
type AppwriteQuery = {
  method: string;
  attribute?: string;
  values: unknown[];
};

export const COURSE_FIELDS = [
  "academic_year",
  "semester",
  "campus_id",
  "course_code",
  "class_name",
  "class_name_th",
  "class_name_en",
  "section",
  "credits",
  "study_time",
  "test_time",
  "campus_name",
  "level_name",
  "revision_code",
  "class_status",
  "class_status_description",
  "class_set",
  "class_set_description",
  "instructor",
  "program",
  "version_year",
  "quota_flag",
  "reserve",
  "fee_adjustment",
  "course_details",
  "capacity",
  "enrolled",
  "available",
  "class_note",
];
export const SUGGESTION_FIELDS = [
  "academic_year",
  "semester",
  "course_code",
  "class_name",
  "class_name_th",
  "class_name_en",
  "section",
  "study_time",
];
export const FULL_COURSE_LIMIT = 500;
export const BROAD_SEARCH_LIMIT = 80;
export const SUGGESTION_LIMIT = 20;
const ONE_DAY_SECONDS = 86_400;
const ONE_WEEK_SECONDS = 604_800;
const ONE_MONTH_SECONDS = 2_592_000;
const ONE_YEAR_SECONDS = 31_536_000;

function appwriteCacheSeconds() {
  const configured = Number(process.env.APPWRITE_COURSE_CACHE_TTL_SECONDS);
  return Number.isFinite(configured)
    ? Math.min(ONE_DAY_SECONDS, Math.max(60, Math.trunc(configured)))
    : ONE_DAY_SECONDS;
}

function sharedCacheSeconds() {
  const configured = Number(process.env.COURSE_API_CACHE_TTL_SECONDS);
  return Number.isFinite(configured)
    ? Math.min(ONE_YEAR_SECONDS, Math.max(300, Math.trunc(configured)))
    : ONE_WEEK_SECONDS;
}

export function courseCacheHeaders() {
  const sharedTtl = sharedCacheSeconds();
  const browserTtl = Math.min(ONE_DAY_SECONDS, sharedTtl);
  const staleTtl = Math.min(ONE_YEAR_SECONDS, Math.max(ONE_MONTH_SECONDS, sharedTtl * 4));
  const sharedPolicy = `public, max-age=${sharedTtl}, stale-while-revalidate=${staleTtl}, stale-if-error=${staleTtl}`;

  return {
    // Keep a device-local copy while allowing deployments to refresh sooner
    // than the shared edge cache when necessary.
    "Cache-Control": `public, max-age=${browserTtl}, stale-if-error=${staleTtl}`,
    // The course catalog is public and identical for every visitor, so one
    // cached response can safely serve all users without touching Appwrite.
    "CDN-Cache-Control": sharedPolicy,
    "Vercel-CDN-Cache-Control": sharedPolicy,
  };
}

export function appwriteQuery(method: string, attribute?: string, values: unknown[] = []): AppwriteQuery {
  return { method, ...(attribute ? { attribute } : {}), values };
}

export function anyOf(queries: AppwriteQuery[]): AppwriteQuery {
  return queries.length === 1 ? queries[0] : appwriteQuery("or", undefined, queries);
}

export const asText = (value: unknown) => (typeof value === "string" ? value : "");
export const asNumber = (value: unknown) => (typeof value === "number" ? value : Number(value) || 0);

export function sanitizeCourseRow(row: AppwriteRow): Course {
  return {
    id: row.$id,
    academicYear: asNumber(row.academic_year),
    semester: asNumber(row.semester),
    code: asText(row.course_code),
    nameTh: asText(row.class_name_th),
    nameEn: asText(row.class_name_en) || asText(row.class_name),
    section: asText(row.section),
    credits: asText(row.credits),
    studyTime: asText(row.study_time),
    testTime: asText(row.test_time),
    campusId: asNumber(row.campus_id),
    campus: asText(row.campus_name),
    levelName: asText(row.level_name),
    revisionCode: asText(row.revision_code),
    status: asText(row.class_status),
    statusDescription: asText(row.class_status_description),
    classSet: asText(row.class_set),
    classSetDescription: asText(row.class_set_description),
    instructor: asText(row.instructor),
    program: asText(row.program),
    versionYear: asText(row.version_year),
    quotaFlag: asText(row.quota_flag),
    reserve: asNumber(row.reserve),
    feeAdjustment: asNumber(row.fee_adjustment),
    courseDetails: asText(row.course_details),
    capacity: asNumber(row.capacity),
    enrolled: asNumber(row.enrolled),
    available: asNumber(row.available),
    note: asText(row.class_note),
  };
}

export type SearchField = "course_code" | "section" | "class_name" | "class_name_th" | "class_name_en";
type SearchMethod = "equal" | "startsWith" | "contains";

export async function fetchRows(
  year: number,
  semester: number,
  searchQueries: AppwriteQuery[],
  limit: number,
  fields = COURSE_FIELDS,
) {
  const endpoint = process.env.APPWRITE_ENDPOINT?.replace(/\/$/, "");
  const projectId = process.env.APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;
  const databaseId = process.env.APPWRITE_DATABASE_ID || "tu_classes";
  const tableId = process.env.APPWRITE_TABLE_ID || "class_sections";

  if (!endpoint || !projectId || !apiKey) throw new Error("Appwrite server configuration is incomplete.");

  const url = new URL(`${endpoint}/tablesdb/${databaseId}/tables/${tableId}/rows`);
  for (const query of [
    ...searchQueries,
    appwriteQuery("equal", "academic_year", [year]),
    appwriteQuery("equal", "semester", [semester]),
    appwriteQuery("limit", undefined, [limit]),
    appwriteQuery("select", undefined, fields),
  ]) {
    url.searchParams.append("queries[]", JSON.stringify(query));
  }
  url.searchParams.set("total", "false");
  url.searchParams.set("ttl", String(appwriteCacheSeconds()));

  return fetch(url, {
    cache: "force-cache",
    signal: AbortSignal.timeout(8_000),
    headers: {
      "X-Appwrite-Project": projectId,
      "X-Appwrite-Key": apiKey,
      "X-Appwrite-Response-Format": "1.9.5",
    },
    next: {
      revalidate: sharedCacheSeconds(),
      tags: ["course-rows"],
    },
  });
}

export async function findRows(
  year: number,
  semester: number,
  matches: Array<{ attribute: SearchField; method: SearchMethod }>,
  value: string,
  limit: number,
  extraQueries: AppwriteQuery[] = [],
  fields = COURSE_FIELDS,
) {
  const matchQueries = matches.map((match) => appwriteQuery(match.method, match.attribute, [value]));
  const response = await fetchRows(year, semester, [...extraQueries, anyOf(matchQueries)], limit, fields);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Appwrite rejected the course query.");
  return Array.isArray(payload.rows) ? payload.rows as AppwriteRow[] : [];
}

export function uniqueRowsById(rows: AppwriteRow[]) {
  return Array.from(new Map(rows.map((row) => [row.$id, row])).values());
}
