import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adminApiError } from "@/lib/admin-api";
import { getPlannerAnalytics } from "@/lib/planner-analytics-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await getPlannerAnalytics(), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const response = adminApiError(error);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}
