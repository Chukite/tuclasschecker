import { NextResponse } from "next/server";
import { listPublicDonorShoutouts } from "@/lib/content-store";

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
};

export async function GET() {
  try {
    return NextResponse.json({ shoutouts: await listPublicDonorShoutouts() }, { headers: CACHE_HEADERS });
  } catch (error) {
    console.error("Public donor shout-outs unavailable", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ shoutouts: [] }, { headers: CACHE_HEADERS });
  }
}
