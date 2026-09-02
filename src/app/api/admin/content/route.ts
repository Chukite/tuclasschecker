import { NextResponse } from "next/server";
import { adminApiError } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminMaintenanceMode, listAdminDonorShoutouts, listAdminNotifications } from "@/lib/content-store";

export async function GET() {
  try {
    await requireAdmin();
    const [notifications, shoutouts, maintenance] = await Promise.all([
      listAdminNotifications(),
      listAdminDonorShoutouts(),
      getAdminMaintenanceMode(),
    ]);
    return NextResponse.json(
      { maintenance, notifications, shoutouts },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return adminApiError(error);
  }
}
