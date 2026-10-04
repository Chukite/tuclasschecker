import { NextResponse } from "next/server";
import { adminApiError, parseAdminJson } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { updateMaintenanceMode } from "@/lib/content-store";
import { validateMaintenanceModeInput } from "@/lib/content-validation";

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const input = validateMaintenanceModeInput(await parseAdminJson(request, 4_096));
    const maintenance = await updateMaintenanceMode(input, admin.$id);
    return NextResponse.json(
      { maintenance },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return adminApiError(error);
  }
}
