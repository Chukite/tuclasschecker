import { NextResponse } from "next/server";
import { adminApiError } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminUsers, parseAdminUserOffset } from "@/lib/admin-user-store";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const query = new URL(request.url).searchParams;
    return NextResponse.json(await listAdminUsers(query.get("search") ?? "", parseAdminUserOffset(query.get("offset"))), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const response = adminApiError(error);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}
