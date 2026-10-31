import { NextResponse } from "next/server";
import { AdminAuthorizationError, requireAdmin } from "@/lib/admin-auth";
import {
  CloudflareAnalyticsError,
} from "@/lib/cloudflare-analytics-client";
import {
  getPublicAnalyticsConfig,
  normalizeAnalyticsHostname,
} from "@/lib/cloudflare-analytics-config";
import { getCloudflareAnalytics } from "@/lib/cloudflare-analytics";
import {
  ANALYTICS_RANGES,
  ANALYTICS_SECTIONS,
  type AnalyticsRange,
  type AnalyticsSection,
} from "@/lib/cloudflare-analytics-types";

export const dynamic = "force-dynamic";

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  Pragma: "no-cache",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...privateHeaders, ...headers } });
}

function parseRequest(request: Request) {
  const url = new URL(request.url);
  const allowed = new Set(["range", "hostname", "section"]);
  for (const key of url.searchParams.keys()) {
    if (!allowed.has(key)) return null;
  }
  for (const key of allowed) {
    const values = url.searchParams.getAll(key);
    if (values.length > 1 || values.some((value) => value.length > 253)) return null;
  }

  const rangeValue = url.searchParams.get("range") || "24h";
  const sectionValue = url.searchParams.get("section") || "overview";
  const publicConfig = getPublicAnalyticsConfig();
  const hostnameValue = url.searchParams.get("hostname") || publicConfig.defaultHostname;
  const hostname = normalizeAnalyticsHostname(hostnameValue);
  if (
    !ANALYTICS_RANGES.includes(rangeValue as AnalyticsRange)
    || !ANALYTICS_SECTIONS.includes(sectionValue as AnalyticsSection)
    || !hostname
    || !publicConfig.hostnames.includes(hostname)
  ) {
    return null;
  }
  return {
    range: rangeValue as AnalyticsRange,
    section: sectionValue as AnalyticsSection,
    hostname,
  };
}

export async function GET(request: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return json({ error: "not_found" }, 404);
    return json({ error: "not_found" }, 404);
  }

  const parsed = parseRequest(request);
  if (!parsed) return json({ error: "invalid_request" }, 400);

  try {
    const data = await getCloudflareAnalytics(parsed);
    return json(data);
  } catch (error) {
    if (!(error instanceof CloudflareAnalyticsError)) {
      return json({ error: "analytics_upstream_failure" }, 502);
    }

    if (error.category === "rate_limit") {
      const retryAfter = error.retryAfterSeconds || 30;
      return json(
        { error: "analytics_rate_limited", retryAfterSeconds: retryAfter },
        503,
        { "Retry-After": String(retryAfter) },
      );
    }
    if (error.category === "timeout" || error.category === "request_budget") {
      return json({ error: "analytics_timeout" }, 504);
    }
    return json({ error: "analytics_upstream_failure" }, 502);
  }
}
