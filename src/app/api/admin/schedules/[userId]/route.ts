import { NextResponse } from "next/server";
import { adminApiError } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminUserSchedule } from "@/lib/admin-schedule-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    await requireAdmin();
    const { userId } = await context.params;

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const schedule = await getAdminUserSchedule(userId);
    if (!schedule) {
      return NextResponse.json({ error: "User schedule not found" }, { status: 404 });
    }

    return NextResponse.json({ schedule }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminApiError(error);
  }
}
