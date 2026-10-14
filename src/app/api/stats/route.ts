import { NextResponse } from "next/server";
import { getPublicUniqueUserCounts } from "@/lib/cloudflare-analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getPublicUniqueUserCounts(), {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
