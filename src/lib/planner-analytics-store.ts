import "server-only";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { AppwriteServerError, appwriteQuery, appwriteServerFetch, getAppwriteServerConfig, tableRowsPath } from "./appwrite-server";
import { buildPlannerAnalytics, PLANNER_ANALYTICS_ACCOUNT_LIMIT, PLANNER_ANALYTICS_CACHE_SECONDS, PLANNER_ANALYTICS_SCHEDULE_LIMIT, type AnalyticsAccount, type AnalyticsScheduleRow } from "./planner-analytics";
import type { PlannerAnalytics } from "./planner-analytics-types";

const PAGE_SIZE = 100;
const FAILURE_BACKOFF_MS = 5 * 60_000;

async function readBounded<T extends { $id: string }>(path: string, key: "rows" | "users", limit: number, order: string, fields?: string[]) {
  const records: T[] = [];
  const seen = new Set<string>();
  let total = 0;
  let fetched = 0;
  let cursor: string | undefined;
  // Bound both requests and rows. Never fall back to a full scan on failure.
  for (let page = 0; page < Math.ceil(limit / PAGE_SIZE); page++) {
    const size = Math.min(PAGE_SIZE, limit - fetched);
    const query = new URLSearchParams();
    query.append("queries[]", appwriteQuery("limit", undefined, [size]));
    query.append("queries[]", appwriteQuery("orderDesc", order));
    if (cursor) query.append("queries[]", appwriteQuery("cursorAfter", undefined, [cursor]));
    if (fields) query.append("queries[]", appwriteQuery("select", undefined, fields));
    const result = await appwriteServerFetch<{ total: number; rows?: T[]; users?: T[] }>(`${path}?${query}`);
    const items = result[key];
    if (!Array.isArray(items) || items.length > size || !Number.isInteger(result.total) || result.total < 0) throw new AppwriteServerError(503);
    total = Math.max(total, result.total);
    fetched += items.length;
    for (const item of items) {
      if (typeof item?.$id !== "string" || !item.$id) throw new AppwriteServerError(503);
      if (!seen.has(item.$id)) { records.push(item); seen.add(item.$id); }
    }
    const lastId = items.at(-1)?.$id;
    if (!lastId || lastId === cursor || items.length < size || fetched >= total) break;
    cursor = lastId;
  }
  return { records, capped: total > records.length };
}

// Cache only the aggregate. Raw account records, credentials, preferences and
// saved schedules stay in memory for this build and never enter the data cache.
// Cache Components is not enabled in this project, so use its existing Data
// Cache without changing the application-wide rendering configuration.
const readCachedSnapshot = unstable_cache(async (scope: string) => {
  void scope;
  const results = await Promise.allSettled([
    readBounded<AnalyticsScheduleRow>(tableRowsPath(getAppwriteServerConfig().scheduleTableId), "rows", PLANNER_ANALYTICS_SCHEDULE_LIMIT, "$updatedAt", ["$id", "schedule", "language", "$updatedAt"]),
    readBounded<AnalyticsAccount>("/users", "users", PLANNER_ANALYTICS_ACCOUNT_LIMIT, "$createdAt"),
  ]);
  const [schedules, accounts] = results;
  if (schedules.status === "rejected") throw schedules.reason;
  if (accounts.status === "rejected") throw accounts.reason;
  return buildPlannerAnalytics({
    schedules: schedules.value.records, accounts: accounts.value.records,
    schedulesCapped: schedules.value.capped, accountsCapped: accounts.value.capped,
  });
}, ["admin-planner-analytics-v1"], { revalidate: PLANNER_ANALYTICS_CACHE_SECONDS });

let pending: { key: string; promise: Promise<PlannerAnalytics> } | undefined;
let failure: { key: string; retryAt: number } | undefined;

// Authorization must happen before calling this function, including cache hits.
export async function getPlannerAnalytics(): Promise<PlannerAnalytics> {
  const config = getAppwriteServerConfig();
  const key = createHash("sha256").update(JSON.stringify([
    config.endpoint, config.projectId, config.databaseId, config.scheduleTableId, config.apiKey,
  ])).digest("hex");
  if (pending?.key === key) return pending.promise;
  if (failure?.key === key && failure.retryAt > Date.now()) throw new AppwriteServerError(503);
  const promise = readCachedSnapshot(key);
  pending = { key, promise };
  try {
    const result = await promise;
    failure = undefined;
    return result;
  } catch (error) {
    failure = { key, retryAt: Date.now() + FAILURE_BACKOFF_MS };
    throw error;
  } finally {
    if (pending?.promise === promise) pending = undefined;
  }
}
