import "server-only";

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { AppwriteServerError, appwriteQuery, appwriteServerFetch, getAppwriteServerConfig, tableRowsPath } from "./appwrite-server";
import { createPlannerAnalyticsAccumulator, PLANNER_ANALYTICS_CACHE_SECONDS, type AnalyticsAccount, type AnalyticsScheduleRow } from "./planner-analytics";
import type { PlannerAnalytics } from "./planner-analytics-types";

const FAILURE_BACKOFF_MS = 5 * 60_000;
let failure: { key: string; retryAt: number } | undefined;

async function readAll<T extends { $id: string }>(options: {
  path: string;
  key: "rows" | "users";
  pageSize: number;
  createdThrough: string;
  controller: AbortController;
  consume: (records: T[]) => number;
  fields?: string[];
}) {
  const { path, key, pageSize, createdThrough, controller, consume, fields } = options;
  let cursor: string | undefined;
  try {
    while (true) {
      controller.signal.throwIfAborted();
      const query = new URLSearchParams();
      query.append("queries[]", appwriteQuery("limit", undefined, [pageSize]));
      // IDs and creation timestamps do not change when someone edits a plan or
      // profile. Freeze membership at the start, then traverse in stable order.
      query.append("queries[]", appwriteQuery("orderAsc", "$id"));
      query.append("queries[]", appwriteQuery("lessThanEqual", "$createdAt", [createdThrough]));
      if (cursor) query.append("queries[]", appwriteQuery("cursorAfter", undefined, [cursor]));
      if (fields) query.append("queries[]", appwriteQuery("select", undefined, fields));
      const result = await appwriteServerFetch<{ rows?: T[]; users?: T[] }>(`${path}?${query}`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)]),
      });
      controller.signal.throwIfAborted();
      const items = result[key];
      if (!Array.isArray(items) || items.length > pageSize || items.some((item) => typeof item?.$id !== "string" || !item.$id)) throw new AppwriteServerError(503);
      // Appwrite can cap its reported total. Exhaust the cursor pages instead
      // of stopping at total, and reject repeated pages rather than undercount.
      if (consume(items) !== items.length) throw new AppwriteServerError(503);
      if (items.length < pageSize) return;
      const lastId = items.at(-1)?.$id;
      if (!lastId || lastId === cursor) throw new AppwriteServerError(503);
      cursor = lastId;
    }
  } catch (error) {
    // A failed source invalidates the entire census. Stop its sibling before
    // it spends quota on more pages of a snapshot that cannot be published.
    controller.abort();
    throw error;
  }
}

// Cache only the aggregate. Raw account records, credentials, preferences and
// saved schedules stay in memory for this build and never enter the data cache.
// Cache Components is not enabled in this project, so use its existing Data
// Cache without changing the application-wide rendering configuration.
const readCachedSnapshot = unstable_cache(async (scope: string) => {
  if (failure?.key === scope && failure.retryAt > Date.now()) throw new AppwriteServerError(503);
  const startedAt = Date.now();
  const createdThrough = new Date(startedAt).toISOString();
  const controller = new AbortController();
  const accumulator = createPlannerAnalyticsAccumulator(startedAt);
  const results = await Promise.allSettled([
    readAll<AnalyticsScheduleRow>({
      path: tableRowsPath(getAppwriteServerConfig().scheduleTableId), key: "rows", pageSize: 25,
      createdThrough, controller, consume: accumulator.addSchedules,
      fields: ["$id", "schedule", "language", "$updatedAt"],
    }),
    readAll<AnalyticsAccount>({
      path: "/users", key: "users", pageSize: 100,
      createdThrough, controller, consume: accumulator.addAccounts,
    }),
  ]);
  if (results.some((result) => result.status === "rejected")) {
    failure = { key: scope, retryAt: Date.now() + FAILURE_BACKOFF_MS };
    throw new AppwriteServerError(503);
  }
  failure = undefined;
  return accumulator.finish();
}, ["admin-planner-analytics-all-users-v2"], { revalidate: PLANNER_ANALYTICS_CACHE_SECONDS });

let pending: { key: string; promise: Promise<PlannerAnalytics> } | undefined;

// Authorization must happen before calling this function, including cache hits.
export async function getPlannerAnalytics(): Promise<PlannerAnalytics> {
  const config = getAppwriteServerConfig();
  const key = createHash("sha256").update(JSON.stringify([
    config.endpoint, config.projectId, config.databaseId, config.scheduleTableId, config.apiKey,
  ])).digest("hex");
  if (pending?.key === key) return pending.promise;
  const promise = readCachedSnapshot(key);
  pending = { key, promise };
  try {
    return await promise;
  } finally {
    if (pending?.promise === promise) pending = undefined;
  }
}
