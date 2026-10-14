import { NextResponse } from "next/server";
import { getStatusPageUrl } from "@/lib/status-page-config";

export function GET() {
  return NextResponse.redirect(getStatusPageUrl(), { status: 307, headers: { "Cache-Control": "no-store" } });
}
