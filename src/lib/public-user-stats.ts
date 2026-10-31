import type { AnalyticsRange } from "./cloudflare-analytics-types";

export type PublicUniqueUserCounts = Record<AnalyticsRange, number | null>;

export const UNIQUE_USER_PERIODS = [
  { range: "24h", label: "Day" },
  { range: "7d", label: "Week" },
  { range: "30d", label: "Month" },
] as const;

export const EMPTY_UNIQUE_USER_COUNTS: PublicUniqueUserCounts = {
  "24h": null,
  "7d": null,
  "30d": null,
};

export const UNIQUE_USER_SOURCE_DESCRIPTION =
  "Cloudflare unique-IP estimates for the whole chukite.me zone, across all hostnames and request sources. "
  + "These estimate IP addresses rather than identified people. The 1-day count covers the last complete 24 hours; "
  + "7-day and 30-day counts cover complete UTC calendar days. A dash means the count is unavailable.";

export function isPublicUniqueUserCounts(value: unknown): value is PublicUniqueUserCounts {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return Object.keys(record).length === UNIQUE_USER_PERIODS.length
    && UNIQUE_USER_PERIODS.every(({ range }) => (
      record[range] === null
      || (typeof record[range] === "number" && Number.isSafeInteger(record[range]) && record[range] >= 0)
    ));
}
