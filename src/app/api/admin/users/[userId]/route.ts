import { NextResponse } from "next/server";
import { adminApiError } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { ContentValidationError } from "@/lib/content-validation";
import { getAdminUserInspection, getAdminUserResource, parseAdminUserOffset, validateAdminUserId } from "@/lib/admin-user-store";
import { ADMIN_USER_RESOURCES, type AdminUserResource } from "@/lib/admin-user-types";

export async function GET(request: Request, context: { params: Promise<{ userId: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    await requireAdmin();
    const { userId } = await context.params;
    validateAdminUserId(userId);
    const query = new URL(request.url).searchParams;
    const resource = query.get("resource");
    if (resource !== null) {
      if (!ADMIN_USER_RESOURCES.includes(resource as AdminUserResource)) throw new ContentValidationError("Invalid user resource.");
      return NextResponse.json(await getAdminUserResource(userId, resource as AdminUserResource, parseAdminUserOffset(query.get("offset"))), { headers });
    }
    const inspection = await getAdminUserInspection(userId);
    if (!inspection) return NextResponse.json({ error: "User not found." }, { status: 404, headers });
    return NextResponse.json(inspection, { headers });
  } catch (error) {
    const response = adminApiError(error);
    response.headers.set("Cache-Control", headers["Cache-Control"]);
    return response;
  }
}
