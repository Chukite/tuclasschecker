import { NextRequest, NextResponse } from "next/server";
import { parseCampusId } from "@/lib/campus";
import { getPublicMaintenanceMode } from "@/lib/content-store";
import type { Course } from "@/lib/types";
import { enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { RequestSecurityError } from "@/lib/request-security";

type AppwriteRow = Record<string, unknown> & { $id: string };
type AppwriteQuery = {
  method: string;
  attribute?: string;
  values: unknown[];
};

const COURSE_FIELDS = [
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
const SUGGESTION_FIELDS = [
  "academic_year",
  "semester",
  "course_code",
  "class_name",
  "class_name_th",
  "class_name_en",
  "section",
  "study_time",
];
const FULL_COURSE_LIMIT = 500;
const BROAD_SEARCH_LIMIT = 80;
const SUGGESTION_LIMIT = 20;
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

function courseCacheHeaders() {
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

function appwriteQuery(method: string, attribute?: string, values: unknown[] = []): AppwriteQuery {
  return { method, ...(attribute ? { attribute } : {}), values };
}

function anyOf(queries: AppwriteQuery[]): AppwriteQuery {
  return queries.length === 1 ? queries[0] : appwriteQuery("or", undefined, queries);
}

const asText = (value: unknown) => (typeof value === "string" ? value : "");
const asNumber = (value: unknown) => (typeof value === "number" ? value : Number(value) || 0);

function sanitize(row: AppwriteRow): Course {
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

type SearchField = "course_code" | "section" | "class_name" | "class_name_th" | "class_name_en";
type SearchMethod = "equal" | "startsWith" | "contains";

async function fetchRows(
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

async function findRows(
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

function uniqueRowsById(rows: AppwriteRow[]) {
  return Array.from(new Map(rows.map((row) => [row.$id, row])).values());
}

function courseResponse(rows: AppwriteRow[]) {
  return NextResponse.json(
    { courses: uniqueRowsById(rows).map(sanitize) },
    { headers: courseCacheHeaders() },
  );
}

function suggestionResponse(rows: AppwriteRow[]) {
  return NextResponse.json(
    {
      courses: uniqueRowsById(rows).map((row) => ({
        id: row.$id,
        academicYear: asNumber(row.academic_year),
        semester: asNumber(row.semester),
        code: asText(row.course_code),
        nameTh: asText(row.class_name_th),
        nameEn: asText(row.class_name_en) || asText(row.class_name),
        section: asText(row.section),
        studyTime: asText(row.study_time),
      })),
    },
    { headers: courseCacheHeaders() },
  );
}

function searchResponse(rows: AppwriteRow[], isSuggestion: boolean) {
  return isSuggestion ? suggestionResponse(rows) : courseResponse(rows);
}

function preferExactRows(rows: AppwriteRow[], attribute: "course_code" | "section", value: string) {
  const exact = rows.filter((row) => asText(row[attribute]).toUpperCase() === value);
  return exact.length > 0 ? exact : rows;
}

export async function GET(request: NextRequest) {
  try {
    await enforceRequestRateLimit(request, "course-search");
  } catch (error) {
    const status = error instanceof RequestSecurityError ? error.status : 503;
    return NextResponse.json({ error: "Course search is temporarily unavailable." }, {
      status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) },
    });
  }
  if ((await getPublicMaintenanceMode()).enabled) {
    return NextResponse.json(
      { code: "maintenance", error: "TU Class Check is temporarily under update." },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": "60",
          "X-TUCC-Maintenance": "1",
        },
      },
    );
  }

  const rawQuery = (request.nextUrl.searchParams.get("q") || "").trim().replace(/\s+/g, " ").slice(0, 128);
  const normalizedQuery = rawQuery.toUpperCase();
  const codeOrSection = normalizedQuery.replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const requestedSection = (request.nextUrl.searchParams.get("section") || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const rawYear = request.nextUrl.searchParams.get("year");
  const rawSemester = request.nextUrl.searchParams.get("semester");
  const year = rawYear === null ? 2569 : Number(rawYear);
  const semester = rawSemester === null ? 1 : Number(rawSemester);
  const rawCampusId = request.nextUrl.searchParams.get("campusId") || "";
  const campusId = rawCampusId ? parseCampusId(rawCampusId) : null;
  const campusQueries = campusId === null
    ? []
    : [appwriteQuery("equal", "campus_id", [campusId])];
  const isSuggestion = request.nextUrl.searchParams.get("suggest") === "1";
  const isSectionLookup = /^\d+$/.test(codeOrSection);
  const isAlphabeticPrefix = /^[A-Z]{2,4}$/.test(codeOrSection);
  const isCourseLookup = normalizedQuery === codeOrSection && (
    isAlphabeticPrefix
    || /^[A-Z]{1,4}\d[A-Z0-9]*$/.test(codeOrSection)
  );

  if (rawQuery.length < 2) {
    return NextResponse.json(
      { error: "กรุณากรอกคำค้นหาอย่างน้อย 2 ตัวอักษร" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!Number.isSafeInteger(year) || year < 2500 || year > 2700
    || !Number.isSafeInteger(semester) || semester < 1 || semester > 3
    || (rawCampusId && campusId === null)) {
    return NextResponse.json(
      { error: "Invalid course search parameters." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    if (requestedSection) {
      const searchQueries = [...campusQueries, appwriteQuery("equal", "section", [requestedSection])];
      if (codeOrSection) searchQueries.push(appwriteQuery("equal", "course_code", [codeOrSection]));
      const response = await fetchRows(year, semester, searchQueries, 5, isSuggestion ? SUGGESTION_FIELDS : COURSE_FIELDS);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Appwrite rejected the course query.");
      return searchResponse(Array.isArray(payload.rows) ? payload.rows as AppwriteRow[] : [], isSuggestion);
    }

    if (isSectionLookup) {
      if (isSuggestion) {
        const rows = await findRows(year, semester, [
          { attribute: "section", method: "startsWith" },
        ], codeOrSection, SUGGESTION_LIMIT, campusQueries, SUGGESTION_FIELDS);
        return suggestionResponse(preferExactRows(rows, "section", codeOrSection));
      }
      const exactRows = await findRows(year, semester, [
        { attribute: "section", method: "equal" },
      ], codeOrSection, FULL_COURSE_LIMIT, campusQueries);
      if (exactRows.length > 0) return courseResponse(exactRows);
      const prefixRows = await findRows(year, semester, [
        { attribute: "section", method: "startsWith" },
      ], codeOrSection, BROAD_SEARCH_LIMIT, campusQueries);
      if (prefixRows.length > 0) return courseResponse(prefixRows);
      return courseResponse([]);
    }

    // Course-like input uses indexed code lookups only. Longer alphabetic
    // input and phrases go directly to the name query, avoiding two empty
    // database reads for common searches such as "ENGLISH".
    if (isCourseLookup) {
      if (isSuggestion || isAlphabeticPrefix) {
        const rows = await findRows(year, semester, [
          { attribute: "course_code", method: "startsWith" },
        ], codeOrSection, isSuggestion ? SUGGESTION_LIMIT : BROAD_SEARCH_LIMIT, campusQueries, isSuggestion ? SUGGESTION_FIELDS : COURSE_FIELDS);
        return searchResponse(preferExactRows(rows, "course_code", codeOrSection), isSuggestion);
      }
      const exactRows = await findRows(year, semester, [
        { attribute: "course_code", method: "equal" },
      ], codeOrSection, FULL_COURSE_LIMIT, campusQueries);
      if (exactRows.length > 0) return courseResponse(exactRows);
      const prefixRows = await findRows(year, semester, [
        { attribute: "course_code", method: "startsWith" },
      ], codeOrSection, BROAD_SEARCH_LIMIT, campusQueries);
      if (prefixRows.length > 0) return courseResponse(prefixRows);
      return courseResponse([]);
    }

    const nameRows = await findRows(year, semester, [
      { attribute: "class_name", method: "contains" },
      { attribute: "class_name_th", method: "contains" },
      { attribute: "class_name_en", method: "contains" },
    ], normalizedQuery, isSuggestion ? SUGGESTION_LIMIT : BROAD_SEARCH_LIMIT, campusQueries, isSuggestion ? SUGGESTION_FIELDS : COURSE_FIELDS);
    return searchResponse(nameRows, isSuggestion);
  } catch (error) {
    console.error("Course search failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { error: "Course search is temporarily unavailable." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
