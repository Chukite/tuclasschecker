import { NextResponse } from "next/server";
import { listPublicNotifications } from "@/lib/content-store";

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
};

export async function GET() {
  try {
    return NextResponse.json({ notifications: await listPublicNotifications() }, { headers: CACHE_HEADERS });
  } catch (error) {
    console.error("Public notifications unavailable", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ notifications: [] }, { headers: CACHE_HEADERS });
  }
}
