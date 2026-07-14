import { NextRequest, NextResponse } from "next/server";
import type { Course } from "@/lib/types";

type AppwriteRow = Record<string, unknown> & { $id: string };

function appwriteQuery(method: string, attribute?: string, values: unknown[] = []) {
  return JSON.stringify({ method, ...(attribute ? { attribute } : {}), values });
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
    campus: asText(row.campus_name),
    instructor: asText(row.instructor),
    capacity: asNumber(row.capacity),
    enrolled: asNumber(row.enrolled),
    available: asNumber(row.available),
    note: asText(row.class_note),
  };
}

type SearchField = "course_code" | "section" | "class_name" | "class_name_th" | "class_name_en";
type SearchMethod = "equal" | "startsWith" | "contains";

async function fetchRows(
  value: string,
  year: number,
  semester: number,
  attribute: SearchField,
  method: SearchMethod,
) {
  const endpoint = process.env.APPWRITE_ENDPOINT?.replace(/\/$/, "");
  const projectId = process.env.APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;
  const databaseId = process.env.APPWRITE_DATABASE_ID || "tu_classes";
  const tableId = process.env.APPWRITE_TABLE_ID || "class_sections";

  if (!endpoint || !projectId || !apiKey) throw new Error("Appwrite server configuration is incomplete.");

  const url = new URL(`${endpoint}/tablesdb/${databaseId}/tables/${tableId}/rows`);
  url.searchParams.append("queries[]", appwriteQuery(method, attribute, [value]));
  url.searchParams.append("queries[]", appwriteQuery("equal", "academic_year", [year]));
  url.searchParams.append("queries[]", appwriteQuery("equal", "semester", [semester]));
  // A single course such as EL105 can have hundreds of sections. The search
  // UI needs the complete set so students can choose a specific section.
  url.searchParams.append("queries[]", appwriteQuery("limit", undefined, [500]));
  url.searchParams.set("total", "false");
  url.searchParams.set("ttl", "120");

  return fetch(url, {
    headers: {
      "X-Appwrite-Project": projectId,
      "X-Appwrite-Key": apiKey,
      "X-Appwrite-Response-Format": "1.9.5",
    },
    cache: "no-store",
  });
}

async function findRows(
  value: string,
  year: number,
  semester: number,
  matches: Array<{ attribute: SearchField; method: SearchMethod }>,
) {
  const responses = await Promise.all(matches.map(async (match) => {
    const response = await fetchRows(value, year, semester, match.attribute, match.method);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Appwrite rejected the course query.");
    return Array.isArray(payload.rows) ? payload.rows as AppwriteRow[] : [];
  }));

  return Array.from(new Map(responses.flat().map((row) => [row.$id, row])).values());
}

export async function GET(request: NextRequest) {
  const rawQuery = (request.nextUrl.searchParams.get("q") || "").trim().replace(/\s+/g, " ").slice(0, 128);
  const codeOrSection = rawQuery.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const requestedSection = (request.nextUrl.searchParams.get("section") || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const year = Number(request.nextUrl.searchParams.get("year")) || 2569;
  const semester = Number(request.nextUrl.searchParams.get("semester")) || 1;

  if (rawQuery.length < 2) {
    return NextResponse.json({ error: "กรุณากรอกคำค้นหาอย่างน้อย 2 ตัวอักษร" }, { status: 400 });
  }

  try {
    if (requestedSection) {
      const sectionRows = await findRows(requestedSection, year, semester, [
        { attribute: "section", method: "equal" },
      ]);
      return NextResponse.json({ courses: sectionRows.map(sanitize) });
    }

    // Prefer exact course and section codes. This keeps all sections of a
    // course together while allowing a student to jump directly to a section.
    if (codeOrSection.length >= 2) {
      const exactRows = await findRows(codeOrSection, year, semester, [
        { attribute: "course_code", method: "equal" },
        { attribute: "section", method: "equal" },
      ]);
      if (exactRows.length > 0) return NextResponse.json({ courses: exactRows.map(sanitize) });
    }

    if (codeOrSection.length >= 2) {
      const prefixRows = await findRows(codeOrSection, year, semester, [
        { attribute: "course_code", method: "startsWith" },
        { attribute: "section", method: "startsWith" },
      ]);
      if (prefixRows.length > 0) return NextResponse.json({ courses: prefixRows.map(sanitize) });
    }

    const nameRows = await findRows(rawQuery.toUpperCase(), year, semester, [
      { attribute: "class_name", method: "contains" },
      { attribute: "class_name_th", method: "contains" },
      { attribute: "class_name_en", method: "contains" },
    ]);
    return NextResponse.json({ courses: nameRows.map(sanitize) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to reach Appwrite.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
