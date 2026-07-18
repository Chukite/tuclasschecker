import { NextResponse } from "next/server";
import { adminApiError, parseAdminJson } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { reorderDonorShoutouts } from "@/lib/content-store";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await parseAdminJson(request) as { orderedIds?: unknown };
    if (!Array.isArray(body.orderedIds) || body.orderedIds.some((id) => typeof id !== "string")) {
      return NextResponse.json({ error: "Invalid reorder request." }, { status: 400 });
    }
    return NextResponse.json({ shoutouts: await reorderDonorShoutouts(body.orderedIds, admin.$id) });
  } catch (error) {
    return adminApiError(error);
  }
}
