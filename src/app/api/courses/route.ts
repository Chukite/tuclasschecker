import { NextRequest, NextResponse } from "next/server";
import { parseCampusId } from "@/lib/campus";
import { getPublicMaintenanceMode } from "@/lib/content-store";
import { enforceRequestRateLimit } from "@/lib/api-rate-limit";
import { RequestSecurityError } from "@/lib/request-security";

import {
  appwriteQuery, asNumber, asText, BROAD_SEARCH_LIMIT, courseCacheHeaders,
  COURSE_FIELDS, fetchRows, findRows, FULL_COURSE_LIMIT, sanitizeCourseRow,
  SUGGESTION_FIELDS, SUGGESTION_LIMIT, uniqueRowsById, type AppwriteRow,
} from "@/lib/course-catalog";

function courseResponse(rows: AppwriteRow[]) {
  return NextResponse.json(
    { courses: uniqueRowsById(rows).map(sanitizeCourseRow) },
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
