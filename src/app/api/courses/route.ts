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

async function fetchRows(code: string, year: number, semester: number, exact = false) {
  const endpoint = process.env.APPWRITE_ENDPOINT?.replace(/\/$/, "");
  const projectId = process.env.APPWRITE_PROJECT_ID;
  const apiKey = process.env.APPWRITE_API_KEY;
  const databaseId = process.env.APPWRITE_DATABASE_ID || "tu_classes";
  const tableId = process.env.APPWRITE_TABLE_ID || "class_sections";

  if (!endpoint || !projectId || !apiKey) throw new Error("Appwrite server configuration is incomplete.");

  const url = new URL(`${endpoint}/tablesdb/${databaseId}/tables/${tableId}/rows`);
  url.searchParams.append("queries[]", appwriteQuery(exact ? "equal" : "startsWith", "course_code", [code]));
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

export async function GET(request: NextRequest) {
  const rawCode = request.nextUrl.searchParams.get("q") || "";
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const year = Number(request.nextUrl.searchParams.get("year")) || 2569;
  const semester = Number(request.nextUrl.searchParams.get("semester")) || 1;

  if (code.length < 2) {
    return NextResponse.json({ error: "กรุณากรอกรหัสวิชาอย่างน้อย 2 ตัวอักษร" }, { status: 400 });
  }

  try {
    // Prefer an exact course-code match. A prefix lookup is retained for
    // partial searches and suggestions, but it must not hide later sections
    // behind results for a similarly named course.
    let response = await fetchRows(code, year, semester, true);
    let payload = await response.json();

    if (!response.ok) {
      return NextResponse.json({ error: payload.message || "Appwrite rejected the course query." }, { status: response.status });
    }

    let rows = Array.isArray(payload.rows) ? payload.rows : [];
    if (rows.length === 0) {
      response = await fetchRows(code, year, semester);
      payload = await response.json();
      if (!response.ok) {
        return NextResponse.json({ error: payload.message || "Appwrite rejected the course query." }, { status: response.status });
      }
      rows = Array.isArray(payload.rows) ? payload.rows : [];
    }

    return NextResponse.json({ courses: rows.map(sanitize) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to reach Appwrite.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
