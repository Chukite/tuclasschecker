import "server-only";

import {
  ANALYTICS_RANGES,
  ANALYTICS_SECTIONS,
  type AnalyticsAvailableRange,
  type AnalyticsBreakdownItem,
  type AnalyticsMetric,
  type AnalyticsMetricUnit,
  type AnalyticsRange,
  type AnalyticsRequest,
  type AnalyticsResponse,
  type AnalyticsSection,
  type AnalyticsSectionData,
  type AnalyticsSectionStatus,
  type AnalyticsSeriesPoint,
} from "./cloudflare-analytics-types";
import {
  CloudflareAnalyticsError,
  cloudflareGraphQL,
  createAnalyticsRequestBudget,
  type AnalyticsRequestBudget,
} from "./cloudflare-analytics-client";
import { getCloudflareAnalyticsConfig, type CloudflareAnalyticsConfig } from "./cloudflare-analytics-config";
import {
  buildDiscoveryQuery,
  buildHttpGroupsQuery,
  buildRumGroupsQuery,
  buildUniqueVisitorsFilter,
  buildUniqueVisitorsQuery,
  type HttpQuerySelection,
  type RumDataset,
  type UniqueVisitorsDataset,
} from "./cloudflare-analytics-queries";
import { normalizeRumQuantile, singleUniqueAggregateValue } from "./cloudflare-analytics-metrics";
import { EMPTY_UNIQUE_USER_COUNTS, type PublicUniqueUserCounts } from "./public-user-stats";

type DatasetSettings = {
  enabled: boolean;
  availableFields: Set<string>;
  notOlderThan: number | null;
  maxDuration: number | null;
  maxPageSize: number | null;
  maxNumberOfFields: number | null;
};

type Discovery = {
  http: DatasetSettings | null;
  httpUniqueHourly: DatasetSettings | null;
  httpUniqueDaily: DatasetSettings | null;
  rumPageload: DatasetSettings | null;
  rumPerformance: DatasetSettings | null;
  rumVitals: DatasetSettings | null;
  hostnameFilter: boolean;
  requestSourceFilter: boolean;
  cacheStatusFilter: boolean;
  discoveredAt: number;
};

type NormalizedRow = {
  count: number | null;
  uniqueVisitors: number | null;
  sums: Record<string, number | null>;
  averages: Record<string, number | null>;
  quantiles: Record<string, number | null>;
  dimensions: Record<string, string | null>;
};

type SourceSnapshot = {
  id: string;
  dataset: string;
  rows: NormalizedRow[];
  fetchedAt: string;
  windowStart: string;
  windowEnd: string;
  sampleInterval: number | null;
  note?: string;
  limit: number;
  truncated: boolean;
};

type SourceResult = {
  snapshot: SourceSnapshot;
  status: "fresh" | "stale";
};

type SourceSpec = {
  id: string;
  dataset?: RumDataset;
  uniqueDataset?: UniqueVisitorsDataset;
  sourceWindow?: RangeWindow;
  dimension?: string;
  dimensions?: string[];
  sums?: string[];
  averages?: string[];
  quantiles?: string[];
  includeCount?: boolean;
  limit: number;
  orderBy?: HttpQuerySelection["orderBy"];
  extraFilters?: Record<string, unknown>;
  topList?: boolean;
  exactLimitComplete?: boolean;
};

type RangeWindow = AnalyticsResponse["window"] & {
  durationSeconds: number;
  bucketField: string;
  bucketCount: number;
};

type SourceOutcome =
  | { kind: "ok"; result: SourceResult }
  | { kind: "unsupported"; reason: string }
  | { kind: "error"; error: CloudflareAnalyticsError };

const DISCOVERY_TTL_MS = 60 * 60 * 1_000;
const STALE_TTL_MS = 10 * 60 * 1_000;
const MAX_SOURCE_CACHE_ENTRIES = 100;
const QUERY_VERSION = "v5";

const discoveryCache = new Map<string, { value: Discovery; expiresAt: number }>();
const discoveryInFlight = new Map<string, Promise<Discovery>>();
const sourceCache = new Map<string, { value: SourceSnapshot; expiresAt: number }>();
const latestSourceCache = new Map<string, { value: SourceSnapshot; savedAt: number }>();
const sourceInFlight = new Map<string, Promise<SourceSnapshot>>();
let publicUniqueUsersCache: { key: string; value: PublicUniqueUserCounts; expiresAt: number } | null = null;
let publicUniqueUsersInFlight: { key: string; task: Promise<PublicUniqueUserCounts> } | null = null;

function nowWindow(range: AnalyticsRange): RangeWindow {
  const durationSeconds = range === "24h" ? 86_400 : range === "7d" ? 604_800 : 2_592_000;
  const isDaily = range === "30d";
  const bucketMs = isDaily ? 86_400_000 : 3_600_000;
  const endMs = Math.floor(Date.now() / bucketMs) * bucketMs;
  const startMs = endMs - durationSeconds * 1_000;

  return {
    start: new Date(startMs).toISOString(),
    end: new Date(endMs).toISOString(),
    bucketSize: isDaily ? "1 day" : "1 hour",
    bucketTimezone: "UTC",
    displayTimezone: "Asia/Bangkok",
    durationSeconds,
    bucketField: isDaily ? "datetimeDay" : "datetimeHour",
    bucketCount: durationSeconds / (bucketMs / 1_000),
  };
}

function newSection(status: AnalyticsSectionStatus, reason: string | null): AnalyticsSectionData {
  return {
    status,
    reason,
    sources: [],
    metrics: {},
    series: [],
    breakdowns: {},
    notices: [],
  };
}

function blankResponse(request: AnalyticsRequest, status: AnalyticsSectionStatus, reason: string) {
  const window = nowWindow(request.range);
  const sections = Object.fromEntries(
    ANALYTICS_SECTIONS.map((section) => [section, newSection(status, reason)]),
  ) as Record<AnalyticsSection, AnalyticsSectionData>;

  return {
    schemaVersion: 1 as const,
    hostname: request.hostname,
    range: request.range,
    section: request.section,
    window: {
      start: window.start,
      end: window.end,
      bucketSize: window.bucketSize,
      bucketTimezone: window.bucketTimezone,
      displayTimezone: window.displayTimezone,
    },
    generatedAt: new Date().toISOString(),
    availableRanges: Object.fromEntries(
      ANALYTICS_RANGES.map((range) => [range, { available: false, reason }]),
    ) as Record<AnalyticsRange, AnalyticsAvailableRange>,
    sections,
  };
}

function numeric(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= Number.MAX_SAFE_INTEGER ? parsed : null;
}

function nonNegativeSetting(value: unknown): number | null {
  const parsed = numeric(value);
  return parsed === null ? null : Math.floor(parsed);
}

function readDatasetSettings(value: unknown): DatasetSettings | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const fields = Array.isArray(record.availableFields)
    ? record.availableFields.filter((field): field is string => typeof field === "string")
    : [];
  return {
    enabled: record.enabled === true,
    availableFields: new Set(fields),
    notOlderThan: nonNegativeSetting(record.notOlderThan),
    maxDuration: nonNegativeSetting(record.maxDuration),
    maxPageSize: nonNegativeSetting(record.maxPageSize),
    maxNumberOfFields: nonNegativeSetting(record.maxNumberOfFields),
  };
}

function hasAvailableField(settings: DatasetSettings, field: string) {
  return settings.availableFields.has(field)
    || settings.availableFields.has("dimensions_" + field)
    || settings.availableFields.has("filter_" + field);
}

function getObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function readDiscovery(data: unknown, config: CloudflareAnalyticsConfig): Discovery {
  const root = getObject(data);
  const viewer = getObject(root?.viewer);
  const zones = Array.isArray(viewer?.zones) ? viewer.zones : [];
  const zone = getObject(zones[0]);
  const zoneSettings = getObject(zone?.settings);
  if (!zoneSettings) throw new CloudflareAnalyticsError("authentication");

  const zoneSchema = getObject(root?.zoneSchema);
  const schemaFields = Array.isArray(zoneSchema?.fields) ? zoneSchema.fields : [];
  const datasetField = schemaFields
    .map(getObject)
    .find((field) => field?.name === "httpRequestsAdaptiveGroups");
  const args = Array.isArray(datasetField?.args) ? datasetField.args.map(getObject) : [];
  const filterArgExists = args.some((arg) => arg?.name === "filter");
  const filterSchema = getObject(root?.filterSchema);
  const inputFields = Array.isArray(filterSchema?.inputFields) ? filterSchema.inputFields.map(getObject) : null;
  const inputNames = inputFields
    ? inputFields.map((field) => field?.name).filter((name): name is string => typeof name === "string")
    : null;

  const http = readDatasetSettings(zoneSettings.httpRequestsAdaptiveGroups);
  const httpUniqueHourly = readDatasetSettings(zoneSettings.httpRequests1hGroups);
  const httpUniqueDaily = readDatasetSettings(zoneSettings.httpRequests1dGroups);
  if (!http) throw new CloudflareAnalyticsError("schema");
  // Cloudflare may omit the generic filter input type from introspection for
  // zone-scoped tokens. When the schema is unavailable, use the active HTTP
  // dataset and keep sending the hostname filter; GraphQL rejects unknown
  // filter fields, so requests still fail closed instead of returning broad data.
  const hostnameFilter = inputNames
    ? filterArgExists && inputNames.includes("clientRequestHTTPHost")
    : http.enabled;
  const requestSourceFilter = inputNames
    ? inputNames.includes("requestSource")
    : true;
  const cacheStatusFilter = inputNames
    ? inputNames.includes("cacheStatus")
    : hasAvailableField(http, "cacheStatus");

  let rumPageload: DatasetSettings | null = null;
  let rumPerformance: DatasetSettings | null = null;
  let rumVitals: DatasetSettings | null = null;
  if (config.accountId) {
    const accounts = Array.isArray(viewer?.accounts) ? viewer.accounts : [];
    const accountSettings = getObject(getObject(accounts[0])?.settings);
    rumPageload = readDatasetSettings(accountSettings?.rumPageloadEventsAdaptiveGroups);
    rumPerformance = readDatasetSettings(accountSettings?.rumPerformanceEventsAdaptiveGroups);
    rumVitals = readDatasetSettings(accountSettings?.rumWebVitalsEventsAdaptiveGroups);
  }

  return {
    http,
    httpUniqueHourly,
    httpUniqueDaily,
    rumPageload,
    rumPerformance,
    rumVitals,
    hostnameFilter,
    requestSourceFilter,
    cacheStatusFilter,
    discoveredAt: Date.now(),
  };
}

async function getDiscovery(
  config: CloudflareAnalyticsConfig,
  budget: AnalyticsRequestBudget,
): Promise<Discovery> {
  const key = config.zoneId + ":" + (config.accountId || "no-account") + ":" + QUERY_VERSION;
  const now = Date.now();
  const cached = discoveryCache.get(key);
  if (cached && cached.expiresAt > now) return cached.value;

  const pending = discoveryInFlight.get(key);
  if (pending) return pending;

  const task = (async () => {
    const query = buildDiscoveryQuery(Boolean(config.accountId));
    const variables: Record<string, unknown> = { zoneTag: config.zoneId };
    if (config.accountId) variables.accountTag = config.accountId;
    const response = await cloudflareGraphQL(
      config.token,
      budget,
      query,
      variables,
      { allowPartialData: true },
    );
    const value = readDiscovery(response.data, config);
    discoveryCache.set(key, { value, expiresAt: Date.now() + DISCOVERY_TTL_MS });
    return value;
  })();

  discoveryInFlight.set(key, task);
  try {
    return await task;
  } finally {
    discoveryInFlight.delete(key);
  }
}

function cacheSet<K, V>(cache: Map<K, V>, key: K, value: V, maxEntries: number) {
  if (!cache.has(key) && cache.size >= maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.delete(key);
  cache.set(key, value);
}

function normalizeGraphQLRows(
  data: unknown,
  spec: SourceSpec,
  window: RangeWindow,
  id: string,
  scope: "zones" | "accounts" = "zones",
): SourceSnapshot {
  const root = getObject(data);
  const viewer = getObject(root?.viewer);
  const scopes = Array.isArray(viewer?.[scope]) ? viewer[scope] as unknown[] : [];
  const scopedObject = getObject(scopes[0]);
  const rawRows = Array.isArray(scopedObject?.rows) ? scopedObject.rows : null;
  if (!rawRows) throw new CloudflareAnalyticsError("upstream");

  const rows: NormalizedRow[] = rawRows.map((raw) => {
    const row = getObject(raw);
    const rawSums = getObject(row?.sum) || {};
    const rawAverages = getObject(row?.avg) || {};
    const rawQuantiles = getObject(row?.quantiles) || {};
    const rawDimensions = getObject(row?.dimensions) || {};
    const rawUnique = getObject(row?.uniq) || {};
    const sums = Object.fromEntries((spec.sums || []).map((field) => [field, numeric(rawSums[field])]));
    const averages = Object.fromEntries((spec.averages || []).map((field) => [field, numeric(rawAverages[field])]));
    const quantiles = Object.fromEntries((spec.quantiles || []).map((field) => [field, numeric(rawQuantiles[field])]));
    const dimensions = Object.fromEntries(
      [...new Set([...(spec.dimensions || []), spec.dimension].filter((field): field is string => Boolean(field)))].map((field) => {
        const value = rawDimensions[field];
        return [field, typeof value === "string" || typeof value === "number" ? String(value) : null];
      }),
    );
    return {
      count: spec.includeCount ? numeric(row?.count) : null,
      uniqueVisitors: numeric(rawUnique.uniques),
      sums,
      averages,
      quantiles,
      dimensions,
    };
  });

  const sampleIntervals = rows
    .map((row) => row.averages.sampleInterval)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const sampleInterval = sampleIntervals.length ? Math.max(...sampleIntervals) : null;

  return {
    id,
    dataset: spec.uniqueDataset || spec.dataset || "httpRequestsAdaptiveGroups",
    rows,
    fetchedAt: new Date().toISOString(),
    windowStart: window.start,
    windowEnd: window.end,
    sampleInterval,
    limit: spec.limit,
    truncated: !spec.topList && !spec.exactLimitComplete && rows.length === spec.limit,
    ...(spec.topList ? { note: "top_list" } : {}),
  };
}

async function fetchNormalizedSource(
  config: CloudflareAnalyticsConfig,
  budget: AnalyticsRequestBudget,
  request: AnalyticsRequest,
  window: RangeWindow,
  spec: SourceSpec,
): Promise<SourceResult> {
  const selection: HttpQuerySelection = {
    dimensions: [...new Set([...(spec.dimensions || []), spec.dimension].filter((field): field is string => Boolean(field)))],
    sums: spec.sums,
    averages: spec.averages,
    quantiles: spec.quantiles,
    includeCount: spec.includeCount,
    limit: spec.limit,
    orderBy: spec.orderBy,
  };
  const query = buildHttpGroupsQuery(selection);
  const baseKey = [
    config.zoneId,
    request.hostname,
    spec.id,
    request.range,
    QUERY_VERSION,
  ].join(":");
  const sourceKey = baseKey + ":" + window.start + ":" + window.end + ":" + window.bucketSize;
  const latestKey = baseKey;
  const now = Date.now();
  const cached = sourceCache.get(sourceKey);
  if (cached && cached.expiresAt > now) {
    return { snapshot: cached.value, status: "fresh" };
  }

  const pending = sourceInFlight.get(sourceKey);
  if (pending) return { snapshot: await pending, status: "fresh" };

  const task = (async () => {
    const filter: Record<string, unknown> = {
      datetime_geq: window.start,
      datetime_lt: window.end,
      ...(spec.extraFilters || {}),
      clientRequestHTTPHost: request.hostname,
      requestSource: "eyeball",
    };
    const response = await cloudflareGraphQL(config.token, budget, query, {
      zoneTag: config.zoneId,
      filter,
    });
    const snapshot = normalizeGraphQLRows(response.data, spec, window, spec.id);
    cacheSet(sourceCache, sourceKey, {
      value: snapshot,
      expiresAt: Date.now() + config.cacheTtlSeconds * 1_000,
    }, MAX_SOURCE_CACHE_ENTRIES);
    cacheSet(latestSourceCache, latestKey, { value: snapshot, savedAt: Date.now() }, MAX_SOURCE_CACHE_ENTRIES);
    return snapshot;
  })();

  sourceInFlight.set(sourceKey, task);
  try {
    return { snapshot: await task, status: "fresh" };
  } catch (error) {
    const stale = latestSourceCache.get(latestKey);
    if (stale && Date.now() - stale.savedAt <= STALE_TTL_MS) {
      return { snapshot: stale.value, status: "stale" };
    }
    throw error;
  } finally {
    sourceInFlight.delete(sourceKey);
  }
}

async function fetchNormalizedUniqueVisitorSource(
  config: CloudflareAnalyticsConfig,
  budget: AnalyticsRequestBudget,
  request: AnalyticsRequest,
  spec: SourceSpec,
): Promise<SourceResult> {
  const dataset = spec.uniqueDataset;
  const window = spec.sourceWindow;
  if (!dataset || !window) throw new CloudflareAnalyticsError("schema");

  const query = buildUniqueVisitorsQuery(dataset, spec.limit);
  const filter = buildUniqueVisitorsFilter(dataset, window.start, window.end);
  const baseKey = [
    config.zoneId,
    spec.id,
    dataset,
    request.range,
    QUERY_VERSION,
  ].join(":");
  const sourceKey = baseKey + ":" + window.start + ":" + window.end;
  const latestKey = baseKey;
  const now = Date.now();
  const cached = sourceCache.get(sourceKey);
  if (cached && cached.expiresAt > now) {
    return { snapshot: cached.value, status: "fresh" };
  }

  const pending = sourceInFlight.get(sourceKey);
  if (pending) return { snapshot: await pending, status: "fresh" };

  const task = (async () => {
    const response = await cloudflareGraphQL(config.token, budget, query, {
      zoneTag: config.zoneId,
      filter,
    });
    const snapshot = normalizeGraphQLRows(response.data, spec, window, spec.id);
    cacheSet(sourceCache, sourceKey, {
      value: snapshot,
      expiresAt: Date.now() + config.cacheTtlSeconds * 1_000,
    }, MAX_SOURCE_CACHE_ENTRIES);
    cacheSet(latestSourceCache, latestKey, { value: snapshot, savedAt: Date.now() }, MAX_SOURCE_CACHE_ENTRIES);
    return snapshot;
  })();

  sourceInFlight.set(sourceKey, task);
  try {
    return { snapshot: await task, status: "fresh" };
  } catch (error) {
    const stale = latestSourceCache.get(latestKey);
    if (stale && Date.now() - stale.savedAt <= STALE_TTL_MS) {
      return { snapshot: stale.value, status: "stale" };
    }
    throw error;
  } finally {
    sourceInFlight.delete(sourceKey);
  }
}

async function fetchNormalizedRumSource(
  config: CloudflareAnalyticsConfig,
  budget: AnalyticsRequestBudget,
  request: AnalyticsRequest,
  window: RangeWindow,
  spec: SourceSpec,
): Promise<SourceResult> {
  const dataset = spec.dataset || "rumPageloadEventsAdaptiveGroups";
  const query = buildRumGroupsQuery({
    dataset,
    dimensions: spec.dimensions || (spec.dimension ? [spec.dimension] : []),
    sums: spec.sums,
    averages: spec.averages,
    quantiles: spec.quantiles,
    includeCount: spec.includeCount,
    includeVisits: spec.sums?.includes("visits"),
    includeSampleInterval: spec.averages?.includes("sampleInterval"),
    limit: spec.limit,
    orderBy: spec.orderBy === "count_DESC" ? spec.orderBy : undefined,
  });
  const baseKey = [
    "rum",
    config.accountId,
    config.siteTag,
    request.hostname,
    spec.id,
    request.range,
    QUERY_VERSION,
  ].join(":");
  const sourceKey = baseKey + ":" + window.start + ":" + window.end + ":" + window.bucketSize;
  const latestKey = baseKey;
  const now = Date.now();
  const cached = sourceCache.get(sourceKey);
  if (cached && cached.expiresAt > now) {
    return { snapshot: cached.value, status: "fresh" };
  }

  const pending = sourceInFlight.get(sourceKey);
  if (pending) return { snapshot: await pending, status: "fresh" };

  const task = (async () => {
    const filter = {
      datetime_geq: window.start,
      datetime_lt: window.end,
      siteTag: config.siteTag,
      requestHost: request.hostname,
      bot: 0,
    };
    const response = await cloudflareGraphQL(config.rumToken, budget, query, {
      accountTag: config.accountId,
      filter,
    });
    const snapshot = normalizeGraphQLRows(response.data, {
      ...spec,
      dataset,
    }, window, spec.id, "accounts");
    cacheSet(sourceCache, sourceKey, {
      value: snapshot,
      expiresAt: Date.now() + config.cacheTtlSeconds * 1_000,
    }, MAX_SOURCE_CACHE_ENTRIES);
    cacheSet(latestSourceCache, latestKey, { value: snapshot, savedAt: Date.now() }, MAX_SOURCE_CACHE_ENTRIES);
    return snapshot;
  })();

  sourceInFlight.set(sourceKey, task);
  try {
    return { snapshot: await task, status: "fresh" };
  } catch (error) {
    const stale = latestSourceCache.get(latestKey);
    if (stale && Date.now() - stale.savedAt <= STALE_TTL_MS) {
      return { snapshot: stale.value, status: "stale" };
    }
    throw error;
  } finally {
    sourceInFlight.delete(sourceKey);
  }
}

function supports(settings: DatasetSettings, parent: "dimensions" | "sum" | "avg" | "quantiles", field: string) {
  if (parent === "dimensions") return hasAvailableField(settings, field);
  return settings.availableFields.has(parent + "_" + field);
}

function supportsQuantile(settings: DatasetSettings, field: string) {
  const snakeSuffix = field.replace(/P([0-9]+)$/, "_p$1");
  return settings.availableFields.has("quantiles_" + field)
    || settings.availableFields.has("quantiles_" + snakeSuffix)
    || settings.availableFields.has(field);
}

function createSpec(
  settings: DatasetSettings,
  request: Omit<SourceSpec, "sums" | "averages" | "quantiles" | "includeCount"> & {
    sumCandidates?: string[];
    averageCandidates?: string[];
    quantileCandidates?: string[];
    includeCount?: boolean;
    requireCount?: boolean;
    requireMetric?: boolean;
    requiredDimensions?: string[];
  },
) {
  const dimensions = [...new Set([...(request.dimensions || []), request.dimension].filter((field): field is string => Boolean(field)))];
  if (dimensions.some((field) => !supports(settings, "dimensions", field))) return null;

  const sums = (request.sumCandidates || []).filter((field) => supports(settings, "sum", field));
  const averages = (request.averageCandidates || []).filter((field) => supports(settings, "avg", field));
  const quantiles = (request.quantileCandidates || []).filter((field) => supportsQuantile(settings, field));
  const includeCount = request.includeCount !== false && settings.availableFields.has("count");

  if (request.requireCount && !includeCount) return null;
  if (request.requireMetric && sums.length + averages.length + quantiles.length === 0) return null;
  if (!includeCount && sums.length + averages.length + quantiles.length === 0) return null;
  const selectedFields = dimensions.length + sums.length + averages.length + quantiles.length + (includeCount ? 1 : 0);
  if (settings.maxNumberOfFields !== null && selectedFields > settings.maxNumberOfFields) return null;

  return {
    ...request,
    dimensions,
    sums,
    averages,
    quantiles,
    includeCount,
  } as SourceSpec;
}

function rangeWindow(range: AnalyticsRange, settings: DatasetSettings): { window: RangeWindow | null; reason: string | null } {
  const durationSeconds = range === "24h" ? 86_400 : range === "7d" ? 604_800 : 2_592_000;
  if (!settings.enabled) return { window: null, reason: "dataset_unavailable" };
  if (settings.notOlderThan === null || settings.maxDuration === null || settings.maxPageSize === null) {
    return { window: null, reason: "query_limits_unavailable" };
  }
  if (durationSeconds > settings.notOlderThan) return { window: null, reason: "range_outside_retention" };
  if (durationSeconds > settings.maxDuration) return { window: null, reason: "range_exceeds_query_duration" };

  const preferred = range === "30d" ? ["datetimeDay", "datetimeHour"] : ["datetimeHour", "datetimeDay"];
  const bucketField = preferred.find((field) => supports(settings, "dimensions", field));
  if (!bucketField) return { window: null, reason: "time_buckets_unavailable" };
  const secondsPerBucket = bucketField === "datetimeDay" ? 86_400 : 3_600;
  const bucketCount = durationSeconds / secondsPerBucket;
  if (settings.maxPageSize < bucketCount) return { window: null, reason: "result_limit_too_small" };

  const bucketMs = secondsPerBucket * 1_000;
  const endMs = Math.floor(Date.now() / bucketMs) * bucketMs;
  const startMs = endMs - durationSeconds * 1_000;
  return {
    window: {
      start: new Date(startMs).toISOString(),
      end: new Date(endMs).toISOString(),
      bucketSize: secondsPerBucket === 86_400 ? "1 day" : "1 hour",
      bucketTimezone: "UTC",
      displayTimezone: "Asia/Bangkok",
      durationSeconds,
      bucketField,
      bucketCount,
    },
    reason: null,
  };
}

function datasetRangeReason(range: AnalyticsRange, settings: DatasetSettings): string | null {
  const durationSeconds = range === "24h" ? 86_400 : range === "7d" ? 604_800 : 2_592_000;
  if (!settings.enabled) return "dataset_unavailable";
  if (settings.notOlderThan === null || settings.maxDuration === null || settings.maxPageSize === null) {
    return "query_limits_unavailable";
  }
  if (durationSeconds > settings.notOlderThan) return "range_outside_retention";
  if (durationSeconds > settings.maxDuration) return "range_exceeds_query_duration";
  if (settings.maxPageSize < 1) return "result_limit_too_small";
  return null;
}

function uniqueVisitorsPlan(
  range: AnalyticsRange,
  hourlySettings: DatasetSettings | null,
  dailySettings: DatasetSettings | null,
  hourlyWindow: RangeWindow,
): { dataset: UniqueVisitorsDataset; window: RangeWindow } | { reason: string } {
  const dataset = range === "24h" ? "httpRequests1hGroups" : "httpRequests1dGroups";
  const settings = range === "24h" ? hourlySettings : dailySettings;
  if (!settings) return { reason: "unique_visitor_metric_unavailable" };

  const rangeReason = datasetRangeReason(range, settings);
  if (rangeReason) return { reason: rangeReason };
  if (!settings.availableFields.has("uniq_uniques")) return { reason: "metric_fields_unavailable" };
  if (settings.maxPageSize === null || settings.maxPageSize < 2) return { reason: "result_limit_too_small" };

  if (range === "24h") return { dataset, window: hourlyWindow };

  const durationSeconds = range === "7d" ? 604_800 : 2_592_000;
  const bucketCount = durationSeconds / 86_400;
  const endMs = Math.floor(Date.now() / 86_400_000) * 86_400_000;
  const startMs = endMs - durationSeconds * 1_000;
  return {
    dataset,
    window: {
      start: new Date(startMs).toISOString(),
      end: new Date(endMs).toISOString(),
      bucketSize: "1 day",
      bucketTimezone: "UTC",
      displayTimezone: "Asia/Bangkok",
      durationSeconds,
      bucketField: "date",
      bucketCount,
    },
  };
}

function metric(
  value: number | null,
  unit: AnalyticsMetricUnit,
  source: string,
  quality: AnalyticsMetric["quality"] = "observed",
  reason?: string,
  note?: string,
): AnalyticsMetric {
  return {
    value,
    unit,
    source,
    quality,
    ...(reason ? { reason } : {}),
    ...(note ? { note } : {}),
  };
}

function sumMetric(rows: NormalizedRow[], field: string, source: string, unit: AnalyticsMetricUnit, result: SourceResult) {
  if (!rows.length) return metric(null, unit, source, "observed", "no_observations");
  const values = rows.map((row) => row.sums[field]);
  const numericValues = values.filter((value): value is number => value !== null && value !== undefined);
  if (numericValues.length !== values.length) {
    return metric(null, unit, source, qualityOf(result.snapshot), "metric_unavailable");
  }
  return metric(
    numericValues.reduce((sum, value) => sum + value, 0),
    unit,
    source,
    qualityOf(result.snapshot),
  );
}

function countMetric(rows: NormalizedRow[], source: string, unit: AnalyticsMetricUnit, result: SourceResult) {
  if (!rows.length) return metric(null, unit, source, "observed", "no_observations");
  const values = rows.map((row) => row.count);
  const numericValues = values.filter((value): value is number => value !== null && value !== undefined);
  if (numericValues.length !== values.length) {
    return metric(null, unit, source, qualityOf(result.snapshot), "metric_unavailable");
  }
  return metric(
    numericValues.reduce((sum, value) => sum + value, 0),
    unit,
    source,
    qualityOf(result.snapshot),
  );
}

function rumQuantileMetric(
  rows: NormalizedRow[],
  field: string,
  source: string,
  unit: "milliseconds" | "unitless",
  result: SourceResult,
) {
  if (!rows.length) return metric(null, unit, source, qualityOf(result.snapshot), "no_observations");
  const rawValue = rows[0].quantiles[field];
  const value = normalizeRumQuantile(rawValue, unit);
  return metric(
    value,
    unit,
    source,
    qualityOf(result.snapshot),
    value === null ? "metric_unavailable" : undefined,
  );
}

function qualityOf(snapshot: SourceSnapshot): AnalyticsMetric["quality"] {
  return snapshot.sampleInterval !== null && snapshot.sampleInterval > 1 ? "estimated" : "observed";
}

function addSource(section: AnalyticsSectionData, snapshot: SourceSnapshot, status: "fresh" | "stale") {
  if (section.sources.some((source) => source.id === snapshot.id)) return;
  section.sources.push({
    id: snapshot.id,
    dataset: snapshot.dataset,
    fetchedAt: snapshot.fetchedAt,
    windowStart: snapshot.windowStart,
    windowEnd: snapshot.windowEnd,
    status,
    sampleInterval: snapshot.sampleInterval,
    ...(snapshot.sampleInterval && snapshot.sampleInterval > 1 ? { note: "adaptive_sampling" } : {}),
  });
}

function addSourceToSections(
  sections: Record<AnalyticsSection, AnalyticsSectionData>,
  result: SourceResult,
  targets: AnalyticsSection[],
) {
  targets.forEach((target) => addSource(sections[target], result.snapshot, result.status));
}

function sourceError(error: unknown): CloudflareAnalyticsError {
  return error instanceof CloudflareAnalyticsError ? error : new CloudflareAnalyticsError("upstream");
}

function rumUnavailableReason(
  outcome: SourceOutcome | undefined,
  unsupportedReason: string | undefined,
  mappingReady: boolean,
) {
  if (outcome?.kind === "error") {
    return outcome.error.category === "authentication"
      ? "browser_analytics_permission_required"
      : "source_request_failed";
  }
  return unsupportedReason || (mappingReady ? "browser_dataset_not_connected" : "browser_analytics_not_configured");
}

function calculateRatio(numerator: number | null, denominator: number | null, source: string, quality: AnalyticsMetric["quality"]) {
  if (numerator === null || denominator === null) return metric(null, "percent", source, quality, "metric_unavailable");
  if (denominator === 0) return metric(null, "percent", source, quality, "zero_denominator");
  return metric((numerator / denominator) * 100, "percent", source, quality);
}

function totalCounts(rows: NormalizedRow[], projection: (row: NormalizedRow) => number | null) {
  if (!rows.length) return null;
  const values = rows.map(projection);
  const numericValues = values.filter((value): value is number => value !== null);
  if (numericValues.length !== values.length) return null;
  return numericValues.reduce((sum, value) => sum + value, 0);
}

function normalizedStatus(value: string | null) {
  const status = value?.trim().toUpperCase();
  return status || "UNKNOWN";
}

function statusNumber(row: NormalizedRow, dimension: string) {
  const raw = row.dimensions[dimension];
  if (!raw || !/^[0-9]{1,3}$/.test(raw)) return null;
  const parsed = Number(raw);
  return parsed >= 100 && parsed <= 599 ? parsed : null;
}

function pathLabel(value: string | null) {
  if (!value) return "/";
  const raw = value.slice(0, 2_048);
  try {
    return new URL(raw, "https://local.invalid").pathname.slice(0, 256) || "/";
  } catch {
    return "/";
  }
}

function rowsAsBreakdown(
  snapshot: SourceSnapshot,
  dimension: string,
  unit: AnalyticsMetricUnit,
  cleanLabel: (value: string | null) => string = (value) => value || "Unknown",
) {
  return snapshot.rows
    .map((row) => ({ label: cleanLabel(row.dimensions[dimension]), value: row.count, unit }))
    .filter((item): item is AnalyticsBreakdownItem => item.value !== null)
    .sort((left, right) => right.value - left.value)
    .slice(0, 10);
}

function appendNotice(section: AnalyticsSectionData, notice: string) {
  if (!section.notices.includes(notice)) section.notices.push(notice);
}

function finalizeSection(section: AnalyticsSectionData, relevantErrors: CloudflareAnalyticsError[]) {
  if (!section.sources.length) {
    if (relevantErrors.length) {
      section.status = "error";
      section.reason = "source_request_failed";
      appendNotice(section, "source_request_failed");
    }
    return;
  }

  const allStale = section.sources.every((source) => source.status === "stale");
  const hasValue = Object.values(section.metrics).some((value) => value.value !== null);
  section.status = allStale ? "stale" : hasValue ? "ok" : "empty";
  section.reason = null;
  if (relevantErrors.length) appendNotice(section, "partial_source_failure");
  if (allStale) appendNotice(section, "stale_data");
}

async function mapLimit<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  }));
  return results;
}

function createRangeAvailability(
  settings: DatasetSettings,
  discovery: Discovery,
  range: AnalyticsRange,
) {
  if (!discovery.hostnameFilter) return { available: false, reason: "hostname_filter_unavailable" };
  if (!discovery.requestSourceFilter) return { available: false, reason: "request_source_filter_unavailable" };
  const result = rangeWindow(range, settings);
  return result.window
    ? { available: true, reason: null }
    : { available: false, reason: result.reason || "range_unavailable" };
}

function emptyApiResponseForConfig(request: AnalyticsRequest, reason: string) {
  return blankResponse(request, "not_configured", reason);
}

export async function getCloudflareAnalytics(request: AnalyticsRequest): Promise<AnalyticsResponse> {
  const config = getCloudflareAnalyticsConfig();
  if (!config.enabled) return emptyApiResponseForConfig(request, "integration_disabled");
  if (!config.token || !config.zoneId || !config.hostnames.includes(request.hostname)) {
    return emptyApiResponseForConfig(request, "missing_configuration");
  }

  const budget = createAnalyticsRequestBudget();
  const discovery = await getDiscovery(config, budget);
  const settings = discovery.http;
  if (!settings) throw new CloudflareAnalyticsError("schema");

  const availableRanges = Object.fromEntries(
    ANALYTICS_RANGES.map((range) => [range, createRangeAvailability(settings, discovery, range)]),
  ) as Record<AnalyticsRange, AnalyticsAvailableRange>;
  const result = rangeWindow(request.range, settings);
  const response = blankResponse(request, "unsupported", "metric_unavailable");
  response.availableRanges = availableRanges;

  if (!discovery.hostnameFilter) {
    response.sections = Object.fromEntries(
      ANALYTICS_SECTIONS.map((section) => [section, newSection("unsupported", "hostname_filter_unavailable")]),
    ) as Record<AnalyticsSection, AnalyticsSectionData>;
    return response;
  }
  if (!discovery.requestSourceFilter) {
    response.sections = Object.fromEntries(
      ANALYTICS_SECTIONS.map((section) => [section, newSection("unsupported", "request_source_filter_unavailable")]),
    ) as Record<AnalyticsSection, AnalyticsSectionData>;
    return response;
  }
  if (!result.window) {
    response.sections = Object.fromEntries(
      ANALYTICS_SECTIONS.map((section) => [section, newSection("unsupported", result.reason || "range_unavailable")]),
    ) as Record<AnalyticsSection, AnalyticsSectionData>;
    return response;
  }

  const window = result.window;
  response.window = {
    start: window.start,
    end: window.end,
    bucketSize: window.bucketSize,
    bucketTimezone: window.bucketTimezone,
    displayTimezone: window.displayTimezone,
  };

  if (settings.enabled !== true) {
    response.sections = Object.fromEntries(
      ANALYTICS_SECTIONS.map((section) => [section, newSection("unsupported", "dataset_unavailable")]),
    ) as Record<AnalyticsSection, AnalyticsSectionData>;
    return response;
  }

  const sectionTargets: Record<string, AnalyticsSection[]> = {
    traffic: ["overview", "performance", "cache", "origin"],
    edgeVisits: ["overview", "visitors"],
    zoneUniqueVisitors: ["visitors"],
    edgeStatus: ["overview"],
    cacheStatus: ["overview", "cache"],
    originStatus: ["origin"],
    timing: ["overview", "performance", "origin"],
    browserSummary: ["visitors"],
    browserPages: ["visitors"],
    browserCountries: ["visitors"],
    browserReferrers: ["visitors"],
    browserBrowsers: ["visitors"],
    browserDevices: ["visitors"],
    browserPageLoad: ["performance"],
    browserVitals: ["performance"],
    cacheTrend: ["cache"],
    uncachedPaths: ["cache"],
  };
  const sectionErrors: Record<AnalyticsSection, CloudflareAnalyticsError[]> = {
    overview: [],
    visitors: [],
    performance: [],
    cache: [],
    origin: [],
  };
  const specs: SourceSpec[] = [];
  const unsupported: Record<string, string> = {};
  const maxPageSize = settings.maxPageSize || 0;
  const rumSettings = discovery.rumPageload;
  const rumMappingReady = Boolean(
    config.accountId
    && config.siteTag
    && config.siteHostname === request.hostname,
  );

  const addSpec = (
    id: string,
    specInput: Parameters<typeof createSpec>[1],
    missingReason = "metric_fields_unavailable",
  ) => {
    const spec = createSpec(settings, specInput);
    if (spec) specs.push(spec);
    else unsupported[id] = missingReason;
  };

  const addRumSpec = (
    id: string,
    specInput: Parameters<typeof createSpec>[1],
    missingReason = "browser_metric_fields_unavailable",
    datasetSettings: DatasetSettings | null = rumSettings,
    dataset: RumDataset = "rumPageloadEventsAdaptiveGroups",
  ) => {
    if (!rumMappingReady) {
      unsupported[id] = "browser_analytics_not_configured";
      return;
    }
    if (!datasetSettings) {
      unsupported[id] = "browser_dataset_unavailable";
      return;
    }
    const rangeReason = datasetRangeReason(request.range, datasetSettings);
    if (rangeReason) {
      unsupported[id] = rangeReason;
      return;
    }
    const spec = createSpec(datasetSettings, specInput);
    if (spec) specs.push({ ...spec, dataset });
    else unsupported[id] = missingReason;
  };

  if (request.section !== "visitors") {
    addSpec("traffic", {
      id: "traffic",
      dimension: window.bucketField,
      sumCandidates: ["edgeResponseBytes"],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireMetric: true,
      requireCount: false,
      limit: Math.max(1, window.bucketCount),
      exactLimitComplete: true,
    }, "traffic_fields_unavailable");
  }

  if (request.section === "overview") {
    addSpec("edgeVisits", {
      id: "edgeVisits",
      sumCandidates: ["visits"],
      includeCount: false,
      requireMetric: true,
      requireCount: false,
      limit: 1,
    }, "edge_visits_unavailable");
    addSpec("edgeStatus", {
      id: "edgeStatus",
      dimension: "edgeResponseStatus",
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: Math.max(1, Math.min(maxPageSize, 1_000)),
    }, "edge_status_unavailable");
    addSpec("cacheStatus", {
      id: "cacheStatus",
      dimension: "cacheStatus",
      sumCandidates: ["edgeResponseBytes"],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: Math.max(1, Math.min(maxPageSize, 1_000)),
    }, "cache_status_unavailable");
  } else if (request.section === "visitors") {
    addSpec("edgeVisits", {
      id: "edgeVisits",
      sumCandidates: ["visits"],
      includeCount: false,
      requireMetric: true,
      requireCount: false,
      limit: 1,
    }, "edge_visits_unavailable");
    const uniquePlan = uniqueVisitorsPlan(
      request.range,
      discovery.httpUniqueHourly,
      discovery.httpUniqueDaily,
      window,
    );
    if ("reason" in uniquePlan) {
      unsupported.zoneUniqueVisitors = uniquePlan.reason;
    } else {
      specs.push({
        id: "zoneUniqueVisitors",
        uniqueDataset: uniquePlan.dataset,
        sourceWindow: uniquePlan.window,
        limit: 2,
        exactLimitComplete: true,
      });
    }
  }

  if (request.section === "origin") {
    addSpec("originStatus", {
      id: "originStatus",
      dimension: "originResponseStatus",
      sumCandidates: ["originResponseBytes"],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: Math.max(1, Math.min(maxPageSize, 1_000)),
    }, "origin_status_unavailable");
  }

  if (request.section === "cache") {
    addSpec("cacheStatus", {
      id: "cacheStatus",
      dimension: "cacheStatus",
      sumCandidates: ["edgeResponseBytes"],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: Math.max(1, Math.min(maxPageSize, 1_000)),
    }, "cache_status_unavailable");
  }

  const timingEnabled = ["overview", "performance", "origin"].includes(request.section);
  const timingQuantiles = timingEnabled ? [
    "edgeTimeToFirstByteMsP50",
    "edgeTimeToFirstByteMsP95",
    "originResponseDurationMsP50",
    "originResponseDurationMsP95",
  ] : [];
  const timingAverages = timingEnabled ? ["edgeTimeToFirstByteMs", "originResponseDurationMs"] : [];
  const availableTimingQuantiles = timingQuantiles.filter((field) => supportsQuantile(settings, field));
  const availableTimingAverages = timingAverages.filter((field) => supports(settings, "avg", field));
  if (!availableTimingQuantiles.length && !availableTimingAverages.length) {
    unsupported.timing = "timing_unavailable";
  } else {
    addSpec("timing", {
      id: "timing",
      dimension: "clientRequestHTTPHost",
      averageCandidates: ["sampleInterval", ...availableTimingAverages],
      quantileCandidates: availableTimingQuantiles,
      includeCount: false,
      requireMetric: true,
      requireCount: false,
      limit: 1,
    }, "timing_unavailable");
  }

  if (request.section === "performance") {
    addRumSpec("browserPageLoad", {
      id: "browserPageLoad",
      quantileCandidates: ["pageLoadTimeP75"],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      requireMetric: true,
      limit: 1,
      exactLimitComplete: true,
    }, "browser_performance_fields_unavailable", discovery.rumPerformance, "rumPerformanceEventsAdaptiveGroups");
    addRumSpec("browserVitals", {
      id: "browserVitals",
      quantileCandidates: [
        "largestContentfulPaintP75",
        "interactionToNextPaintP75",
        "cumulativeLayoutShiftP75",
      ],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      requireMetric: true,
      limit: 1,
      exactLimitComplete: true,
    }, "browser_vitals_fields_unavailable", discovery.rumVitals, "rumWebVitalsEventsAdaptiveGroups");
  }

  if (request.section === "visitors") {
    const rumLimit = Math.min(10, rumSettings?.maxPageSize || 10);
    addRumSpec("browserSummary", {
      id: "browserSummary",
      sumCandidates: ["visits"],
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      requireMetric: true,
      limit: 1,
      exactLimitComplete: true,
    });
    addRumSpec("browserPages", {
      id: "browserPages",
      dimension: "requestPath",
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: rumLimit,
      orderBy: "count_DESC",
      topList: true,
    });
    addRumSpec("browserCountries", {
      id: "browserCountries",
      dimension: "countryName",
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: rumLimit,
      orderBy: "count_DESC",
      topList: true,
    });
    addRumSpec("browserReferrers", {
      id: "browserReferrers",
      dimension: "refererHost",
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: rumLimit,
      orderBy: "count_DESC",
      topList: true,
    });
    addRumSpec("browserBrowsers", {
      id: "browserBrowsers",
      dimension: "userAgentBrowser",
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: rumLimit,
      orderBy: "count_DESC",
      topList: true,
    });
    addRumSpec("browserDevices", {
      id: "browserDevices",
      dimension: "deviceType",
      averageCandidates: ["sampleInterval"],
      includeCount: true,
      requireCount: true,
      limit: rumLimit,
      orderBy: "count_DESC",
      topList: true,
    });
  }

  if (request.section === "cache") {
    const groupedBucketCount = window.bucketCount * 16;
    if (!discovery.cacheStatusFilter || maxPageSize < window.bucketCount * 4) {
      unsupported.cacheTrend = "cache_trend_unavailable";
    } else {
      addSpec("cacheTrend", {
        id: "cacheTrend",
        dimensions: [window.bucketField, "cacheStatus"],
        sumCandidates: ["edgeResponseBytes"],
        averageCandidates: ["sampleInterval"],
        includeCount: true,
        requireCount: true,
        limit: Math.max(1, Math.min(maxPageSize, groupedBucketCount)),
      }, "cache_trend_unavailable");
    }

    if (!discovery.cacheStatusFilter) {
      unsupported.uncachedPaths = "cache_status_filter_unavailable";
    } else {
      addSpec("uncachedPaths", {
        id: "uncachedPaths",
        dimension: "clientRequestPath",
        averageCandidates: ["sampleInterval"],
        includeCount: true,
        requireCount: true,
        limit: Math.min(10, maxPageSize),
        orderBy: "count_DESC",
        extraFilters: { cacheStatus_notin: ["HIT", "hit"] },
        topList: true,
      }, "top_uncached_paths_unavailable");
    }
  }

  const outcomes: Record<string, SourceOutcome> = {};
  const results = await mapLimit(specs, 3, async (spec): Promise<SourceOutcome> => {
    try {
      return {
        kind: "ok",
        result: spec.uniqueDataset
          ? await fetchNormalizedUniqueVisitorSource(config, budget, request, spec)
          : spec.dataset
          ? await fetchNormalizedRumSource(config, budget, request, window, spec)
          : await fetchNormalizedSource(config, budget, request, window, spec),
      };
    } catch (error) {
      return { kind: "error", error: sourceError(error) };
    }
  });
  specs.forEach((spec, index) => { outcomes[spec.id] = results[index]; });

  const successful = Object.values(outcomes).filter((item): item is Extract<SourceOutcome, { kind: "ok" }> => item.kind === "ok");
  const failed = Object.values(outcomes).filter((item): item is Extract<SourceOutcome, { kind: "error" }> => item.kind === "error");
  if (!successful.length && failed.length) {
    const priority = ["rate_limit", "timeout", "authentication", "upstream", "schema", "request_budget"] as const;
    const dominant = priority.map((category) => failed.find((item) => item.error.category === category)).find(Boolean);
    throw dominant?.error || failed[0].error;
  }

  for (const [id, outcome] of Object.entries(outcomes)) {
    const targets = sectionTargets[id] || [];
    if (outcome.kind === "ok") {
      addSourceToSections(response.sections, outcome.result, targets);
    } else if (outcome.kind === "error") {
      targets.forEach((target) => sectionErrors[target].push(outcome.error));
      targets.forEach((target) => appendNotice(response.sections[target], "partial_source_failure"));
    }
  }
  for (const [id, reason] of Object.entries(unsupported)) {
    (sectionTargets[id] || []).forEach((target) => appendNotice(response.sections[target], reason));
  }

  const trafficOutcome = outcomes.traffic;
  if (trafficOutcome?.kind === "ok" && !trafficOutcome.result.snapshot.truncated) {
    const snapshot = trafficOutcome.result.snapshot;
    const rows = snapshot.rows;
    const requests = countMetric(rows, "traffic", "requests", trafficOutcome.result);
    const bytes = sumMetric(rows, "edgeResponseBytes", "traffic", "bytes", trafficOutcome.result);
    const series: AnalyticsSeriesPoint[] = rows
      .map((row) => ({
        timestamp: row.dimensions[window.bucketField] || "",
        values: {
          requests: row.count,
          edgeResponseBytes: row.sums.edgeResponseBytes,
        },
      }))
      .filter((point) => Boolean(point.timestamp))
      .sort((left, right) => left.timestamp.localeCompare(right.timestamp));

    response.sections.overview.metrics.requests = requests;
    response.sections.overview.metrics.responseBytes = bytes;
    response.sections.overview.series = series;
    response.sections.visitors.series = series;
    response.sections.performance.series = series;
    response.sections.cache.series = series.map((point) => ({ ...point, values: { ...point.values } }));
    response.sections.origin.series = series;
  } else {
    const reason = trafficOutcome?.kind === "unsupported"
      ? trafficOutcome.reason
      : trafficOutcome?.kind === "error"
        ? "source_request_failed"
        : unsupported.traffic || "metric_unavailable";
    response.sections.overview.metrics.requests = metric(null, "requests", "traffic", "observed", reason);
    response.sections.overview.metrics.responseBytes = metric(null, "bytes", "traffic", "observed", reason);
  }

  const edgeVisitsOutcome = outcomes.edgeVisits;
  if (edgeVisitsOutcome?.kind === "ok") {
    const visits = sumMetric(
      edgeVisitsOutcome.result.snapshot.rows,
      "visits",
      "edgeVisits",
      "visits",
      edgeVisitsOutcome.result,
    );
    response.sections.overview.metrics.edgeVisits = { ...visits, note: "cloudflare_edge_visits" };
    response.sections.visitors.metrics.edgeVisits = { ...visits, note: "cloudflare_edge_visits" };
  } else {
    const reason = edgeVisitsOutcome?.kind === "error"
      ? "source_request_failed"
      : unsupported.edgeVisits || "edge_visits_unavailable";
    response.sections.overview.metrics.edgeVisits = metric(null, "visits", "edgeVisits", "observed", reason);
    response.sections.visitors.metrics.edgeVisits = metric(null, "visits", "edgeVisits", "observed", reason);
  }

  if (request.section === "visitors") {
    const uniqueOutcome = outcomes.zoneUniqueVisitors;
    if (uniqueOutcome?.kind === "ok") {
      const snapshot = uniqueOutcome.result.snapshot;
      const rows = snapshot.rows;
      const value = snapshot.truncated
        ? null
        : singleUniqueAggregateValue(rows.map((row) => row.uniqueVisitors));
      const reason = rows.length === 0
        ? "no_observations"
        : rows.length > 1
          ? "unique_result_grouped"
          : value === null
            ? "metric_unavailable"
            : undefined;
      response.sections.visitors.metrics.uniqueVisitors = metric(
        value,
        "unique_ips",
        "zoneUniqueVisitors",
        "estimated",
        reason,
      );
    } else {
      const reason = uniqueOutcome?.kind === "error"
        ? "source_request_failed"
        : unsupported.zoneUniqueVisitors || "unique_visitor_metric_unavailable";
      response.sections.visitors.metrics.uniqueVisitors = metric(
        null,
        "unique_ips",
        "zoneUniqueVisitors",
        "estimated",
        reason,
      );
    }
  }

  const edgeStatusOutcome = outcomes.edgeStatus;
  if (edgeStatusOutcome?.kind === "ok") {
    const snapshot = edgeStatusOutcome.result.snapshot;
    const rows = snapshot.rows;
    if (!snapshot.truncated) {
      const total = totalCounts(rows, (row) => row.count);
      const errorRows = rows.filter((row) => {
        const status = statusNumber(row, "edgeResponseStatus");
        return status !== null && status >= 500;
      });
      const errorCount = rows.length ? (totalCounts(errorRows, (row) => row.count) ?? 0) : null;
      response.sections.overview.metrics.edge5xxRate = calculateRatio(
        errorCount,
        total,
        "edgeStatus",
        qualityOf(snapshot),
      );
      response.sections.overview.metrics.edge5xxRequests = metric(
        errorCount,
        "requests",
        "edgeStatus",
        qualityOf(snapshot),
      );
      response.sections.overview.breakdowns.edgeStatuses = rowsAsBreakdown(
        snapshot,
        "edgeResponseStatus",
        "requests",
        (value) => value || "Unknown",
      );
    } else {
      response.sections.overview.metrics.edge5xxRate = metric(null, "percent", "edgeStatus", "estimated", "result_truncated");
      response.sections.overview.metrics.edge5xxRequests = metric(null, "requests", "edgeStatus", "estimated", "result_truncated");
    }
  } else {
    const reason = edgeStatusOutcome?.kind === "error" ? "source_request_failed" : unsupported.edgeStatus || "metric_unavailable";
    response.sections.overview.metrics.edge5xxRate = metric(null, "percent", "edgeStatus", "observed", reason);
    response.sections.overview.metrics.edge5xxRequests = metric(null, "requests", "edgeStatus", "observed", reason);
  }

  const cacheOutcome = outcomes.cacheStatus;
  if (cacheOutcome?.kind === "ok") {
    const snapshot = cacheOutcome.result.snapshot;
    if (!snapshot.truncated) {
      const rows = snapshot.rows;
      const total = totalCounts(rows, (row) => row.count);
      const hitRows = rows.filter((row) => normalizedStatus(row.dimensions.cacheStatus) === "HIT");
      const hitRequests = rows.length ? (totalCounts(hitRows, (row) => row.count) ?? 0) : null;
      const hitBytes = rows.length ? (totalCounts(hitRows, (row) => row.sums.edgeResponseBytes) ?? 0) : null;
      const rate = calculateRatio(hitRequests, total, "cacheStatus", qualityOf(snapshot));
      response.sections.overview.metrics.strictCacheHitRate = rate;
      response.sections.cache.metrics.strictCacheHitRate = rate;
      response.sections.cache.metrics.cacheHitResponseBytes = metric(
        hitBytes,
        "bytes",
        "cacheStatus",
        qualityOf(snapshot),
        hitBytes === null ? "metric_unavailable" : undefined,
      );
      response.sections.cache.breakdowns.statuses = rowsAsBreakdown(
        snapshot,
        "cacheStatus",
        "requests",
        (value) => normalizedStatus(value),
      );
      response.sections.cache.metrics.cacheStatusRequests = countMetric(rows, "cacheStatus", "requests", cacheOutcome.result);
    } else {
      response.sections.overview.metrics.strictCacheHitRate = metric(null, "percent", "cacheStatus", "estimated", "result_truncated");
      response.sections.cache.metrics.strictCacheHitRate = metric(null, "percent", "cacheStatus", "estimated", "result_truncated");
      response.sections.cache.metrics.cacheHitResponseBytes = metric(null, "bytes", "cacheStatus", "estimated", "result_truncated");
    }
  } else {
    const reason = cacheOutcome?.kind === "error" ? "source_request_failed" : unsupported.cacheStatus || "metric_unavailable";
    response.sections.overview.metrics.strictCacheHitRate = metric(null, "percent", "cacheStatus", "observed", reason);
    response.sections.cache.metrics.strictCacheHitRate = metric(null, "percent", "cacheStatus", "observed", reason);
    response.sections.cache.metrics.cacheHitResponseBytes = metric(null, "bytes", "cacheStatus", "observed", reason);
  }

  const originOutcome = outcomes.originStatus;
  if (originOutcome?.kind === "ok") {
    const snapshot = originOutcome.result.snapshot;
    if (!snapshot.truncated) {
      const rows = snapshot.rows;
      const observedOriginRows = rows.filter((row) => {
        const status = Number(row.dimensions.originResponseStatus);
        return Number.isFinite(status) && status > 0;
      });
      const observedCount = rows.length ? (totalCounts(observedOriginRows, (row) => row.count) ?? 0) : null;
      const origin5xxRows = observedOriginRows.filter((row) => {
        const status = statusNumber(row, "originResponseStatus");
        return status !== null && status >= 500;
      });
      const origin5xxCount = rows.length ? (totalCounts(origin5xxRows, (row) => row.count) ?? 0) : null;
      response.sections.origin.metrics.requestsWithOriginResponse = metric(
        observedCount,
        "requests",
        "originStatus",
        qualityOf(snapshot),
        observedCount === null ? "metric_unavailable" : undefined,
        "observed_origin_responses",
      );
      response.sections.origin.metrics.originResponseBytes = sumMetric(
        observedOriginRows,
        "originResponseBytes",
        "originStatus",
        "bytes",
        originOutcome.result,
      );
      response.sections.origin.metrics.originHttp5xxRate = calculateRatio(
        origin5xxCount,
        observedCount,
        "originStatus",
        qualityOf(snapshot),
      );
      response.sections.origin.breakdowns.statuses = rowsAsBreakdown(
        { ...snapshot, rows: observedOriginRows },
        "originResponseStatus",
        "requests",
        (value) => value || "Unknown",
      );
    } else {
      response.sections.origin.metrics.requestsWithOriginResponse = metric(null, "requests", "originStatus", "estimated", "result_truncated");
      response.sections.origin.metrics.originResponseBytes = metric(null, "bytes", "originStatus", "estimated", "result_truncated");
      response.sections.origin.metrics.originHttp5xxRate = metric(null, "percent", "originStatus", "estimated", "result_truncated");
    }
  } else {
    const reason = originOutcome?.kind === "error" ? "source_request_failed" : unsupported.originStatus || "metric_unavailable";
    response.sections.origin.metrics.requestsWithOriginResponse = metric(null, "requests", "originStatus", "observed", reason);
    response.sections.origin.metrics.originResponseBytes = metric(null, "bytes", "originStatus", "observed", reason);
    response.sections.origin.metrics.originHttp5xxRate = metric(null, "percent", "originStatus", "observed", reason);
  }

  const timingOutcome = outcomes.timing;
  if (timingOutcome?.kind === "ok") {
    const snapshot = timingOutcome.result.snapshot;
    const row = snapshot.rows[0];
    const quantileFields: Array<[string, string, AnalyticsMetricUnit, AnalyticsSection[]]> = [
      ["edgeTimeToFirstByteMsP50", "edgeTtfbP50", "milliseconds", ["overview", "performance"]],
      ["edgeTimeToFirstByteMsP95", "edgeTtfbP95", "milliseconds", ["overview", "performance"]],
      ["originResponseDurationMsP50", "originResponseP50", "milliseconds", ["overview", "performance", "origin"]],
      ["originResponseDurationMsP95", "originResponseP95", "milliseconds", ["overview", "performance", "origin"]],
    ];
    quantileFields.forEach(([field, key, unit, targets]) => {
      if (!row) return;
      const value = row.quantiles[field];
      targets.forEach((target) => {
        response.sections[target].metrics[key] = metric(
          value ?? null,
          unit,
          "timing",
          qualityOf(snapshot),
          value === null || value === undefined ? "metric_unavailable" : undefined,
        );
      });
    });
    const averageFields: Array<[string, string, AnalyticsSection[]]> = [
      ["edgeTimeToFirstByteMs", "edgeTtfbAverage", ["performance"]],
      ["originResponseDurationMs", "originResponseAverage", ["performance", "origin"]],
    ];
    averageFields.forEach(([field, key, targets]) => {
      if (!row || !(field in row.averages)) return;
      targets.forEach((target) => {
        response.sections[target].metrics[key] = metric(
          row.averages[field],
          "milliseconds",
          "timing",
          qualityOf(snapshot),
          row.averages[field] === null ? "metric_unavailable" : undefined,
          field === "originResponseDurationMs" ? "excludes_cached_requests" : undefined,
        );
      });
    });
  }
  for (const section of ["overview", "performance", "origin"] as const) {
    for (const key of ["edgeTtfbP50", "edgeTtfbP95", "originResponseP50", "originResponseP95"] as const) {
      response.sections[section].metrics[key] ||= metric(null, "milliseconds", "timing", "observed", unsupported.timing || "timing_unavailable");
    }
  }

  const browserPageLoadOutcome = outcomes.browserPageLoad;
  if (browserPageLoadOutcome?.kind === "ok") {
    const result = browserPageLoadOutcome.result;
    response.sections.performance.metrics.browserPageLoadP75 = rumQuantileMetric(
      result.snapshot.rows,
      "pageLoadTimeP75",
      "browserPageLoad",
      "milliseconds",
      result,
    );
    response.sections.performance.metrics.browserPageLoadSamples = countMetric(
      result.snapshot.rows,
      "browserPageLoad",
      "page_views",
      result,
    );
  } else {
    const reason = rumUnavailableReason(browserPageLoadOutcome, unsupported.browserPageLoad, rumMappingReady);
    response.sections.performance.metrics.browserPageLoadP75 = metric(null, "milliseconds", "browserPageLoad", "observed", reason);
    response.sections.performance.metrics.browserPageLoadSamples = metric(null, "page_views", "browserPageLoad", "observed", reason);
    if (reason === "browser_analytics_permission_required") {
      appendNotice(response.sections.performance, reason);
    }
  }

  const browserVitalsOutcome = outcomes.browserVitals;
  if (browserVitalsOutcome?.kind === "ok") {
    const result = browserVitalsOutcome.result;
    const rows = result.snapshot.rows;
    response.sections.performance.metrics.lcpP75 = rumQuantileMetric(
      rows,
      "largestContentfulPaintP75",
      "browserVitals",
      "milliseconds",
      result,
    );
    response.sections.performance.metrics.inpP75 = rumQuantileMetric(
      rows,
      "interactionToNextPaintP75",
      "browserVitals",
      "milliseconds",
      result,
    );
    response.sections.performance.metrics.clsP75 = rumQuantileMetric(
      rows,
      "cumulativeLayoutShiftP75",
      "browserVitals",
      "unitless",
      result,
    );
    response.sections.performance.metrics.browserVitalsSamples = countMetric(
      rows,
      "browserVitals",
      "page_views",
      result,
    );
  } else {
    const reason = rumUnavailableReason(browserVitalsOutcome, unsupported.browserVitals, rumMappingReady);
    response.sections.performance.metrics.lcpP75 = metric(null, "milliseconds", "browserVitals", "observed", reason);
    response.sections.performance.metrics.inpP75 = metric(null, "milliseconds", "browserVitals", "observed", reason);
    response.sections.performance.metrics.clsP75 = metric(null, "unitless", "browserVitals", "observed", reason);
    response.sections.performance.metrics.browserVitalsSamples = metric(null, "page_views", "browserVitals", "observed", reason);
    if (reason === "browser_analytics_permission_required") {
      appendNotice(response.sections.performance, reason);
    }
  }

  const browserSummaryOutcome = outcomes.browserSummary;
  if (browserSummaryOutcome?.kind === "ok") {
    const browserResult = browserSummaryOutcome.result;
    response.sections.visitors.metrics.pageViews = countMetric(
      browserResult.snapshot.rows,
      "browserSummary",
      "page_views",
      browserResult,
    );
    response.sections.visitors.metrics.browserVisits = sumMetric(
      browserResult.snapshot.rows,
      "visits",
      "browserSummary",
      "visits",
      browserResult,
    );
  } else {
    const reason = browserSummaryOutcome?.kind === "error"
      ? browserSummaryOutcome.error.category === "authentication"
        ? "browser_analytics_permission_required"
        : "source_request_failed"
      : unsupported.browserSummary || "metric_unavailable";
    response.sections.visitors.metrics.pageViews = metric(null, "page_views", "browserSummary", "observed", reason);
    response.sections.visitors.metrics.browserVisits = metric(null, "visits", "browserSummary", "observed", reason);
    if (reason === "browser_analytics_permission_required") {
      appendNotice(response.sections.visitors, reason);
    }
  }

  const pagesOutcome = outcomes.browserPages;
  if (pagesOutcome?.kind === "ok") {
    response.sections.visitors.breakdowns.topRequestedPaths = rowsAsBreakdown(
      pagesOutcome.result.snapshot,
      "requestPath",
      "page_views",
      pathLabel,
    );
  }
  const countriesOutcome = outcomes.browserCountries;
  if (countriesOutcome?.kind === "ok") {
    response.sections.visitors.breakdowns.countries = rowsAsBreakdown(
      countriesOutcome.result.snapshot,
      "countryName",
      "page_views",
    );
  }
  const referrersOutcome = outcomes.browserReferrers;
  if (referrersOutcome?.kind === "ok") {
    response.sections.visitors.breakdowns.referrers = rowsAsBreakdown(
      referrersOutcome.result.snapshot,
      "refererHost",
      "page_views",
    );
  }
  const browsersOutcome = outcomes.browserBrowsers;
  if (browsersOutcome?.kind === "ok") {
    response.sections.visitors.breakdowns.browsers = rowsAsBreakdown(
      browsersOutcome.result.snapshot,
      "userAgentBrowser",
      "page_views",
    );
  }
  const devicesOutcome = outcomes.browserDevices;
  if (devicesOutcome?.kind === "ok") {
    response.sections.visitors.breakdowns.deviceTypes = rowsAsBreakdown(
      devicesOutcome.result.snapshot,
      "deviceType",
      "page_views",
    );
  }

  const cacheTrendOutcome = outcomes.cacheTrend;
  if (cacheTrendOutcome?.kind === "ok") {
    const snapshot = cacheTrendOutcome.result.snapshot;
    if (!snapshot.truncated) {
      const points = new Map<string, { total: number; hit: number; valid: boolean }>();
      for (const row of snapshot.rows) {
        const timestamp = row.dimensions[window.bucketField];
        const status = normalizedStatus(row.dimensions.cacheStatus);
        if (!timestamp || row.count === null) continue;
        const point = points.get(timestamp) || { total: 0, hit: 0, valid: true };
        point.total += row.count;
        if (status === "HIT") point.hit += row.count;
        points.set(timestamp, point);
      }
      const rateByTimestamp = new Map(
        [...points.entries()].map(([timestamp, point]) => [
          timestamp,
          point.total > 0 ? (point.hit / point.total) * 100 : null,
        ]),
      );
      response.sections.cache.series = response.sections.cache.series.map((point) => ({
        ...point,
        values: { ...point.values, cacheHitRate: rateByTimestamp.get(point.timestamp) ?? null },
      }));
    } else {
      appendNotice(response.sections.cache, "cache_trend_result_truncated");
    }
  }

  const uncachedOutcome = outcomes.uncachedPaths;
  if (uncachedOutcome?.kind === "ok") {
    response.sections.cache.breakdowns.topUncachedPaths = rowsAsBreakdown(
      uncachedOutcome.result.snapshot,
      "clientRequestPath",
      "requests",
      pathLabel,
    );
  }

  for (const section of ANALYTICS_SECTIONS) {
    const relevantErrors = sectionErrors[section];
    const sectionSourcesBefore = response.sections[section].sources.length;
    if (sectionSourcesBefore === 0 && unsupported[section]) {
      response.sections[section].reason = unsupported[section];
    }
    finalizeSection(response.sections[section], relevantErrors);
  }

  const requiredMetrics: Partial<Record<AnalyticsSection, string[]>> = {
    performance: [
      "edgeTtfbP50",
      "edgeTtfbP95",
      "originResponseP50",
      "originResponseP95",
      "edgeTtfbAverage",
      "originResponseAverage",
      "browserPageLoadP75",
      "lcpP75",
      "inpP75",
      "clsP75",
    ],
    cache: ["strictCacheHitRate", "cacheHitResponseBytes"],
    origin: ["requestsWithOriginResponse", "originHttp5xxRate", "originResponseP50", "originResponseP95", "originResponseAverage"],
  };
  for (const [sectionName, keys] of Object.entries(requiredMetrics) as Array<[AnalyticsSection, string[]]>) {
    const section = response.sections[sectionName];
    const available = keys.some((key) => section.metrics[key]?.value !== null && section.metrics[key]?.value !== undefined);
    if (!available && section.status !== "error") {
      section.status = "unsupported";
      section.reason = sectionName === "performance"
        ? (unsupported.timing || "performance_metrics_unavailable")
        : sectionName === "cache"
          ? (unsupported.cacheStatus || "cache_metrics_unavailable")
          : (unsupported.originStatus || "origin_metrics_unavailable");
    }
  }

  response.generatedAt = new Date().toISOString();
  return response;
}

/** Fixed public projection: three whole-zone estimates, with no private dashboard data. */
export async function getPublicUniqueUserCounts(): Promise<PublicUniqueUserCounts> {
  const config = getCloudflareAnalyticsConfig();
  if (!config.enabled || !config.token || !config.zoneId) return { ...EMPTY_UNIQUE_USER_COUNTS };

  const key = `${config.zoneId}:${config.cacheTtlSeconds}`;
  if (publicUniqueUsersCache?.key === key && publicUniqueUsersCache.expiresAt > Date.now()) {
    return { ...publicUniqueUsersCache.value };
  }
  if (publicUniqueUsersInFlight?.key === key) return { ...await publicUniqueUsersInFlight.task };

  const task = (async (): Promise<PublicUniqueUserCounts> => {
    const counts = { ...EMPTY_UNIQUE_USER_COUNTS };
    try {
      const budget = createAnalyticsRequestBudget();
      const discovery = await getDiscovery(config, budget);
      const outcomes = await Promise.allSettled(ANALYTICS_RANGES.map(async (range) => {
        const plan = uniqueVisitorsPlan(range, discovery.httpUniqueHourly, discovery.httpUniqueDaily, nowWindow(range));
        if ("reason" in plan) return null;

        const { snapshot } = await fetchNormalizedUniqueVisitorSource(
          config,
          budget,
          { range, hostname: config.hostnames[0] || "", section: "visitors" },
          {
            id: "zoneUniqueVisitors",
            uniqueDataset: plan.dataset,
            sourceWindow: plan.window,
            limit: 2,
            exactLimitComplete: true,
          },
        );
        // Grouped unique counts cannot be added without counting repeat visitors twice.
        const value = snapshot.truncated
          ? null
          : singleUniqueAggregateValue(snapshot.rows.map((row) => row.uniqueVisitors));
        return value !== null && Number.isSafeInteger(value) ? value : null;
      }));
      outcomes.forEach((outcome, index) => {
        counts[ANALYTICS_RANGES[index]] = outcome.status === "fulfilled" ? outcome.value : null;
      });
    } catch {
      // Unavailable configuration or upstream data must never become a fabricated zero.
    }

    // Cache failures as well as successes so public traffic cannot repeatedly hit the provider.
    publicUniqueUsersCache = {
      key,
      value: counts,
      expiresAt: Date.now() + config.cacheTtlSeconds * 1_000,
    };
    return counts;
  })();
  publicUniqueUsersInFlight = { key, task };
  try {
    return { ...await task };
  } finally {
    if (publicUniqueUsersInFlight?.task === task) publicUniqueUsersInFlight = null;
  }
}
