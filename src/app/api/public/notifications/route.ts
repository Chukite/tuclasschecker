import { NextResponse } from "next/server";
import { listPublicDonorShoutouts, listPublicNotifications } from "@/lib/content-store";

const CACHE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET() {
  const [notificationResult, shoutoutResult] = await Promise.allSettled([listPublicNotifications(), listPublicDonorShoutouts()]);
  if (notificationResult.status === "rejected") console.error("Public notifications unavailable", notificationResult.reason instanceof Error ? notificationResult.reason.name : "UnknownError");
  if (shoutoutResult.status === "rejected") console.error("Public donor shout-outs unavailable", shoutoutResult.reason instanceof Error ? shoutoutResult.reason.name : "UnknownError");
  return NextResponse.json({
    notifications: notificationResult.status === "fulfilled" && Array.isArray(notificationResult.value) ? notificationResult.value : [],
    shoutouts: shoutoutResult.status === "fulfilled" && Array.isArray(shoutoutResult.value) ? shoutoutResult.value : [],
  }, { headers: CACHE_HEADERS });
}
