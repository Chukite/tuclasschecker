export const ANALYTICS_RANGES = ["24h", "7d", "30d"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const ANALYTICS_SECTIONS = ["overview", "visitors", "performance", "cache", "origin"] as const;
export type AnalyticsSection = (typeof ANALYTICS_SECTIONS)[number];

export type AnalyticsSectionStatus =
  | "ok"
  | "empty"
  | "unsupported"
  | "not_configured"
  | "stale"
  | "error";

export type AnalyticsMetricUnit =
  | "requests"
  | "visits"
  | "bytes"
  | "percent"
  | "milliseconds"
  | "unitless"
  | "page_views"
  | "unique_ips"
  | "events";

export type AnalyticsMetric = {
  value: number | null;
  unit: AnalyticsMetricUnit;
  source: string;
  quality: "observed" | "estimated";
  reason?: string;
  note?: string;
};

export type AnalyticsSource = {
  id: string;
  dataset: string;
  fetchedAt: string;
  windowStart: string;
  windowEnd: string;
  status: "fresh" | "stale";
  sampleInterval: number | null;
  note?: string;
};

export type AnalyticsSeriesPoint = {
  timestamp: string;
  values: Record<string, number | null>;
};

export type AnalyticsBreakdownItem = {
  label: string;
  value: number;
  unit: AnalyticsMetricUnit;
};

export type AnalyticsSectionData = {
  status: AnalyticsSectionStatus;
  reason: string | null;
  sources: AnalyticsSource[];
  metrics: Record<string, AnalyticsMetric>;
  series: AnalyticsSeriesPoint[];
  breakdowns: Record<string, AnalyticsBreakdownItem[]>;
  notices: string[];
};

export type AnalyticsAvailableRange = {
  available: boolean;
  reason: string | null;
};

export type AnalyticsResponse = {
  schemaVersion: 1;
  hostname: string;
  range: AnalyticsRange;
  section: AnalyticsSection;
  window: {
    start: string;
    end: string;
    bucketSize: "1 hour" | "1 day";
    bucketTimezone: "UTC";
    displayTimezone: "Asia/Bangkok";
  };
  generatedAt: string;
  availableRanges: Record<AnalyticsRange, AnalyticsAvailableRange>;
  sections: Record<AnalyticsSection, AnalyticsSectionData>;
};

export type AnalyticsRequest = {
  range: AnalyticsRange;
  hostname: string;
  section: AnalyticsSection;
};
