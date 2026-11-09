import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  cacheOptions: vi.fn(),
  cached: new Map<string, { value: unknown; until: number }>(),
  config: { endpoint: "https://example.com/v1", projectId: "project", databaseId: "db", scheduleTableId: "plans", apiKey: "server-secret" },
}));

vi.mock("next/cache", () => ({ unstable_cache: (fn: (...args: string[]) => Promise<unknown>, keys: string[], options: { revalidate: number }) => {
  mocks.cacheOptions(options);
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

function populate(total: number) {
  mocks.fetch.mockImplementation(async (path: string) => {
    const query = queries(path);
    const limit = query.find((item) => item.method === "limit").values[0];
    const cursor = query.find((item) => item.method === "cursorAfter")?.values[0];
    const start = cursor ? Number(cursor.split("-").at(-1)) + 1 : 0;
    const users = path.startsWith("/users?");
    const items = Array.from({ length: Math.min(limit, Math.max(0, total - start)) }, (_, index) => users
      ? { $id: `private-account-${start + index}`, email: "private@example.com", password: "secret-hash", prefs: { facultyId: "science" } }
      : { $id: `private-plan-${start + index}`, schedule: JSON.stringify([{ id: "course", code: "TU100", planYear: 1, planTerm: 1 }]) });
    return { [users ? "users" : "rows"]: items, total };
  });
}

describe("quota-bounded planner analytics store", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.cached.clear();
    mocks.config.projectId = "project";
    populate(10_000);
  });
  afterEach(() => vi.useRealTimers());

  it("reads at most 200 schedule rows and 500 Auth accounts with no per-user, course-table, or write calls", async () => {
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const data = await getPlannerAnalytics();
    expect(data.scope).toMatchObject({ schedules: 200, accounts: 500, schedulesCapped: true, accountsCapped: true });
    expect(data.courses[0].count).toBe(200);
    expect(mocks.fetch).toHaveBeenCalledTimes(7);
    const paths = mocks.fetch.mock.calls.map(([path]) => path as string);
    expect(paths.filter((path) => path.startsWith("/tablesdb/"))).toHaveLength(2);
    expect(paths.filter((path) => path.startsWith("/users?"))).toHaveLength(5);
    expect(mocks.fetch.mock.calls.every((call) => call.length === 1)).toBe(true);
    expect(queries(paths[0])).toContainEqual({ method: "select", values: ["$id", "schedule", "language", "$updatedAt"] });
    expect(mocks.cacheOptions).toHaveBeenCalledWith({ revalidate: 86_400 });
    expect(JSON.stringify([...mocks.cached.values()])).not.toMatch(/private-account|private-plan|private@example|secret-hash|server-secret/);
  });

  it("coalesces simultaneous opens and reuses the shared snapshot across fresh server modules", async () => {
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const [first, second] = await Promise.all([getPlannerAnalytics(), getPlannerAnalytics()]);
    expect(first).toEqual(second);
    expect(mocks.fetch).toHaveBeenCalledTimes(7);
    vi.resetModules();
    const { getPlannerAnalytics: nextInstance } = await import("./planner-analytics-store");
    expect(await nextInstance()).toEqual(first);
    expect(mocks.fetch).toHaveBeenCalledTimes(7);
    mocks.config.projectId = "other-project";
    await nextInstance();
    expect(mocks.fetch).toHaveBeenCalledTimes(14);
  });

  it("stops after a short page instead of probing for more rows", async () => {
    populate(3);
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const data = await getPlannerAnalytics();
    expect(data.scope).toMatchObject({ schedules: 3, accounts: 3, schedulesCapped: false, accountsCapped: false });
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps repeated daily reads free of database work and renews after 24 hours", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-09T00:00:00Z"));
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    const first = await getPlannerAnalytics();
    vi.setSystemTime(new Date("2026-11-09T23:59:59Z"));
    expect(await getPlannerAnalytics()).toEqual(first);
    expect(mocks.fetch).toHaveBeenCalledTimes(7);
    vi.setSystemTime(new Date("2026-11-10T00:00:01Z"));
    expect((await getPlannerAnalytics()).generatedAt).not.toBe(first.generatedAt);
    expect(mocks.fetch).toHaveBeenCalledTimes(14);
  });

  it("backs off after an upstream failure without a scan fallback or caching misleading zeroes", async () => {
    mocks.fetch.mockRejectedValue(new Error("upstream unavailable"));
    const { getPlannerAnalytics } = await import("./planner-analytics-store");
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    await expect(getPlannerAnalytics()).rejects.toThrow();
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    expect(mocks.cached.size).toBe(0);
  });
});
