import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  cacheOptions: vi.fn(),
  cached: new Map<string, { value: unknown; until: number }>(),
  config: { endpoint: "https://example.com/v1", projectId: "project", databaseId: "db", scheduleTableId: "plans", apiKey: "server-secret" },
}));

vi.mock("next/cache", () => ({ unstable_cache: (fn: (...args: string[]) => Promise<unknown>, keys: string[], options: { revalidate: number }) => {
  mocks.cacheOptions(options, keys);
  return async (...args: string[]) => {
    const key = JSON.stringify([keys, args]);
    const cached = mocks.cached.get(key);
    if (cached && cached.until > Date.now()) return cached.value;
    const value = await fn(...args);
    mocks.cached.set(key, { value, until: Date.now() + options.revalidate * 1000 });
    return value;
  };
} }));

vi.mock("./appwrite-server", async (importOriginal) => ({
  ...await importOriginal<typeof import("./appwrite-server")>(),
  appwriteServerFetch: mocks.fetch,
  getAppwriteServerConfig: () => mocks.config,
  tableRowsPath: () => "/tablesdb/db/tables/plans/rows",
}));

function queries(path: string) {
  return new URL(path, "https://example.com").searchParams.getAll("queries[]").map((value) => JSON.parse(value));
}

function populate(total: number, reportedTotal = Math.min(total, 5_000), accountTotal = total) {
  mocks.fetch.mockImplementation(async (path: string) => {
    const query = queries(path);
    const limit = query.find((item) => item.method === "limit").values[0];
    const cursor = query.find((item) => item.method === "cursorAfter")?.values[0];
    const start = cursor ? Number(cursor.split("-").at(-1)) + 1 : 0;
    const users = path.startsWith("/users?");
    const items = Array.from({ length: Math.min(limit, Math.max(0, (users ? accountTotal : total) - start)) }, (_, index) => users
      ? { $id: `private-account-${String(start + index).padStart(8, "0")}`, email: "private@example.com", password: "secret-hash", prefs: { facultyId: start + index === accountTotal - 1 ? "engineering" : "science" } }
      : { $id: `private-plan-${String(start + index).padStart(8, "0")}`, schedule: JSON.stringify([{ id: "course", code: start + index === total - 1 ? "LATE101" : "TU100", planYear: 1, planTerm: 1 }]) });
    return { [users ? "users" : "rows"]: items, total: reportedTotal };
  });
}

describe("complete cached planner analytics store", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.cached.clear();
    mocks.config.projectId = "project";
    populate(251);
  });
  afterEach(() => vi.useRealTimers());

  it("reads every plan and account beyond both old limits and Appwrite's capped total, without per-user or write calls", async () => {
    populate(10_001);
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const data = await getPlannerAnalytics();
    expect(data.scope).toMatchObject({ coverage: "all", schedules: 10_001, accounts: 10_001 });
    expect(data.courses.find((item) => item.id === "TU100")?.count).toBe(10_000);
    expect(data.courses.find((item) => item.id === "LATE101")?.count).toBe(1);
    expect(data.faculties.find((item) => item.id === "engineering")?.count).toBe(1);
    expect(mocks.fetch).toHaveBeenCalledTimes(502);
    const paths = mocks.fetch.mock.calls.map(([path]) => path as string);
    expect(paths.filter((path) => path.startsWith("/tablesdb/"))).toHaveLength(401);
    expect(paths.filter((path) => path.startsWith("/users?"))).toHaveLength(101);
    expect(mocks.fetch.mock.calls.every(([, init]) => !init.method && !init.body && init.signal instanceof AbortSignal)).toBe(true);
    expect(queries(paths[0])).toContainEqual({ method: "select", values: ["$id", "schedule", "language", "$updatedAt"] });
    expect(queries(paths[0])).toContainEqual({ method: "orderAsc", attribute: "$id", values: [] });
    const cutoffs = paths.map((path) => queries(path).find((query) => query.method === "lessThanEqual" && query.attribute === "$createdAt")?.values[0]);
    expect(cutoffs.every((cutoff) => typeof cutoff === "string")).toBe(true);
    expect(new Set(cutoffs).size).toBe(1);
    expect(mocks.cacheOptions).toHaveBeenCalledWith({ revalidate: 86_400 }, ["admin-planner-analytics-all-users-v2"]);
    expect(JSON.stringify([...mocks.cached.values()])).not.toMatch(/private-account|private-plan|private@example|secret-hash|server-secret/);
  });

  it("coalesces simultaneous opens and reuses the shared snapshot across fresh server modules", async () => {
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const [first, second] = await Promise.all([getPlannerAnalytics(), getPlannerAnalytics()]);
    expect(first).toEqual(second);
    expect(mocks.fetch).toHaveBeenCalledTimes(14);
    vi.resetModules();
    const { getPlannerAnalytics: nextInstance } = await import("./planner-analytics-store");
    expect(await nextInstance()).toEqual(first);
    expect(mocks.fetch).toHaveBeenCalledTimes(14);
    mocks.config.projectId = "other-project";
    await nextInstance();
    expect(mocks.fetch).toHaveBeenCalledTimes(28);
  });

  it("stops after a short page instead of probing for more rows", async () => {
    populate(3);
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const data = await getPlannerAnalytics();
    expect(data.scope).toMatchObject({ coverage: "all", schedules: 3, accounts: 3 });
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it("reads the terminal page for exact page multiples even when the reported total is zero", async () => {
    populate(100, 0);
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    expect((await getPlannerAnalytics()).scope).toMatchObject({ schedules: 100, accounts: 100, coverage: "all" });
    expect(mocks.fetch).toHaveBeenCalledTimes(7);
  });

  it("includes accounts without cloud plans in every profile distribution", async () => {
    populate(3, 9, 9);
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const data = await getPlannerAnalytics();
    expect(data.scope).toMatchObject({ schedules: 3, accounts: 9 });
    expect(data.faculties.reduce((sum, item) => sum + item.count, 0)).toBe(9);
    expect(data.programs.reduce((sum, item) => sum + item.count, 0)).toBe(9);
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps repeated daily reads free of database work and renews after 24 hours", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-09T00:00:00Z"));
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const first = await getPlannerAnalytics();
    vi.setSystemTime(new Date("2026-11-09T23:59:59Z"));
    expect(await getPlannerAnalytics()).toEqual(first);
    expect(mocks.fetch).toHaveBeenCalledTimes(14);
    vi.setSystemTime(new Date("2026-11-10T00:00:01Z"));
    expect((await getPlannerAnalytics()).generatedAt).not.toBe(first.generatedAt);
    expect(mocks.fetch).toHaveBeenCalledTimes(28);
  });

  it("backs off after an upstream failure without restarting a census or caching misleading zeroes", async () => {
    mocks.fetch.mockRejectedValue(new Error("upstream unavailable"));
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    expect(mocks.cached.size).toBe(0);
  });

  it("rejects a failed late page rather than publishing a partial population", async () => {
    const populatePage = mocks.fetch.getMockImplementation()!;
    mocks.fetch.mockImplementation((path: string) => {
      if (path.startsWith("/tablesdb/") && queries(path).some((query) => query.method === "cursorAfter" && query.values[0] === "private-plan-00000099")) {
        return Promise.reject(new Error("late page failed"));
      }
      return populatePage(path);
    });
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.cached.size).toBe(0);
    const calls = mocks.fetch.mock.calls.length;
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.fetch).toHaveBeenCalledTimes(calls);
  });

  it("rejects repeated pages and cancels the sibling scan instead of looping or caching incomplete counts", async () => {
    const populatePage = mocks.fetch.getMockImplementation()!;
    mocks.fetch.mockImplementation((path: string) => {
      if (path.startsWith("/tablesdb/")) {
        const parsed = new URL(path, "https://example.com");
        const firstPage = parsed.searchParams.getAll("queries[]").filter((value) => JSON.parse(value).method !== "cursorAfter");
        const query = new URLSearchParams();
        firstPage.forEach((value) => query.append("queries[]", value));
        return populatePage(`${parsed.pathname}?${query}`);
      }
      return populatePage(path);
    });
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.cached.size).toBe(0);
    expect(mocks.fetch.mock.calls.filter(([path]) => path.startsWith("/tablesdb/"))).toHaveLength(2);
    expect(mocks.fetch.mock.calls.every(([, init]) => init.signal.aborted)).toBe(true);
  });
});
