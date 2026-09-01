import { NextResponse } from "next/server";
import { adminApiError } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminDonorShoutouts, listAdminNotifications } from "@/lib/content-store";

export async function GET() {
  try {
    await requireAdmin();
    const [notifications, shoutouts] = await Promise.all([
      listAdminNotifications(),
      listAdminDonorShoutouts(),
    ]);
    return NextResponse.json(
      { notifications, shoutouts },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return adminApiError(error);
  }
}
