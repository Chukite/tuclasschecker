import { NextResponse } from "next/server";
import { listPublicDonorShoutouts, publicContentCacheHeaders } from "@/lib/content-store";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET() {
  try {
    return NextResponse.json({ shoutouts: await listPublicDonorShoutouts() }, { headers: publicContentCacheHeaders() });
  } catch (error) {
    console.error("Public donor shout-outs unavailable", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ shoutouts: [] }, { headers: NO_STORE_HEADERS });
  }
}
