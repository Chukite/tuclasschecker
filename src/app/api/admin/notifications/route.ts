import { NextResponse } from "next/server";
import { adminApiError, validateAdminMutationRequest } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { createNotification, listAdminNotifications } from "@/lib/content-store";
import { validateNotificationInput } from "@/lib/content-validation";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ notifications: await listAdminNotifications() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    validateAdminMutationRequest(request);
    const input = validateNotificationInput(await request.json());
    return NextResponse.json({ notification: await createNotification(input, admin.$id) }, { status: 201 });
  } catch (error) {
    return adminApiError(error);
  }
}
