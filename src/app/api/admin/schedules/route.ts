import { NextResponse } from "next/server";
import { adminApiError } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminUserSchedules } from "@/lib/admin-schedule-store";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const search = url.searchParams.get("search") || undefined;
    const course = url.searchParams.get("course") || undefined;
    const searchType = (url.searchParams.get("type") as "auto" | "course" | "user" | null) || undefined;
    const limit = url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined;
    const recent = url.searchParams.get("recent") === "true";

    const result = await listAdminUserSchedules({
      search,
      course,
      searchType,
      limit,
      ...(recent ? { recent: true } : {}),
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminApiError(error);
  }
}
