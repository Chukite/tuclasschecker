import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  graphQL: vi.fn(),
  config: vi.fn(),
}));

vi.mock("./cloudflare-analytics-config", () => ({ getCloudflareAnalyticsConfig: mocks.config }));
vi.mock("./cloudflare-analytics-client", async (importOriginal) => ({
  ...await importOriginal<typeof import("./cloudflare-analytics-client")>(),
  cloudflareGraphQL: mocks.graphQL,
}));

import { EMPTY_UNIQUE_USER_COUNTS, isPublicUniqueUserCounts } from "./public-user-stats";

const config = {
  enabled: true,
  token: "private-token",
  rumToken: "private-rum-token",
  zoneId: "a".repeat(32),
  accountId: "",
  hostnames: ["tuclasscheck.chukite.me"],
  siteTag: "",
  siteHostname: "",
  cacheTtlSeconds: 60,
};

function discovery() {
  const settings = {
    enabled: true,
    availableFields: ["uniq_uniques"],
    notOlderThan: 31 * 86_400,
    maxDuration: 31 * 86_400,
    maxPageSize: 1_000,
    maxNumberOfFields: 20,
  };
  return {
    viewer: {
      zones: [{ settings: {
        httpRequestsAdaptiveGroups: settings,
        httpRequests1hGroups: settings,
        httpRequests1dGroups: settings,
      } }],
    },
  };
}

function queryResult(query: string, variables: { filter?: Record<string, string> }) {
  if (query.includes("StatisticsDiscovery")) return { data: discovery(), hasErrors: false };
  if (!query.includes("StatisticsUniqueVisitors")) throw new Error("Unexpected private analytics query");
  const filter = variables.filter || {};
  const days = filter.date_geq
    ? (Date.parse(filter.date_lt) - Date.parse(filter.date_geq)) / 86_400_000
    : 1;
  return { data: { viewer: { zones: [{ rows: [{ uniq: { uniques: days === 1 ? 0 : days * 100 } }] }] } }, hasErrors: false };
}

beforeEach(() => {
  vi.resetModules();
  mocks.config.mockReset().mockReturnValue(config);
  mocks.graphQL.mockReset().mockImplementation((_token, _budget, query, variables) => Promise.resolve(queryResult(query, variables)));
});

describe("public unique user counts", () => {
  it("publishes only the three counts and shares queries across simultaneous page/API requests", async () => {
    const { getPublicUniqueUserCounts } = await import("./cloudflare-analytics");
    const { GET } = await import("@/app/api/stats/route");
    const [first, second, response] = await Promise.all([
      getPublicUniqueUserCounts(),
      getPublicUniqueUserCounts(),
      GET(),
    ]);
    const expected = { "24h": 0, "7d": 700, "30d": 3000 };
    expect(first).toEqual(expected);
    expect(second).toEqual(expected);
    expect(await response.json()).toEqual(expected);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
    expect(mocks.graphQL).toHaveBeenCalledTimes(4);
    for (const [token, , query, variables] of mocks.graphQL.mock.calls.slice(1)) {
      expect(token).toBe(config.token);
      expect(query).not.toContain("dimensions");
      expect(Object.keys(variables)).toEqual(["zoneTag", "filter"]);
      expect(Object.keys(variables.filter)).toHaveLength(2);
    }
    first["7d"] = 99;
    expect(await getPublicUniqueUserCounts()).toEqual(expected);
    expect(mocks.graphQL).toHaveBeenCalledTimes(4);
  });

  it("does not call Cloudflare when disabled and preserves unavailable counts as null", async () => {
    mocks.config.mockReturnValue({ ...config, enabled: false });
    const { getPublicUniqueUserCounts } = await import("./cloudflare-analytics");
    expect(await getPublicUniqueUserCounts()).toEqual(EMPTY_UNIQUE_USER_COUNTS);
    expect(mocks.graphQL).not.toHaveBeenCalled();
  });

  it("caches upstream failures without leaking provider messages or inventing zeroes", async () => {
    mocks.graphQL.mockRejectedValue(new Error("private upstream message with credentials"));
    const { getPublicUniqueUserCounts } = await import("./cloudflare-analytics");
    expect(await getPublicUniqueUserCounts()).toEqual(EMPTY_UNIQUE_USER_COUNTS);
    expect(await getPublicUniqueUserCounts()).toEqual(EMPTY_UNIQUE_USER_COUNTS);
    expect(mocks.graphQL).toHaveBeenCalledTimes(1);
  });

  it("rejects grouped unique totals while retaining independently available periods", async () => {
    mocks.graphQL.mockImplementation((_token, _budget, query, variables) => {
      if (query.includes("rows: httpRequests1hGroups")) {
        return Promise.resolve({
          data: { viewer: { zones: [{ rows: [{ uniq: { uniques: 10 } }, { uniq: { uniques: 20 } }] }] } },
          hasErrors: false,
        });
      }
      return Promise.resolve(queryResult(query, variables));
    });
    const { getPublicUniqueUserCounts } = await import("./cloudflare-analytics");
    expect(await getPublicUniqueUserCounts()).toEqual({ "24h": null, "7d": 700, "30d": 3000 });
  });

  it("does not request a range beyond the provider's advertised limits", async () => {
    mocks.graphQL.mockImplementation((_token, _budget, query, variables) => {
      if (query.includes("StatisticsDiscovery")) {
        const data = discovery();
        data.viewer.zones[0].settings.httpRequests1dGroups.maxDuration = 7 * 86_400;
        return Promise.resolve({ data, hasErrors: false });
      }
      return Promise.resolve(queryResult(query, variables));
    });
    const { getPublicUniqueUserCounts } = await import("./cloudflare-analytics");
    expect(await getPublicUniqueUserCounts()).toEqual({ "24h": 0, "7d": 700, "30d": null });
    expect(mocks.graphQL).toHaveBeenCalledTimes(3);
  });
});

describe("public response validation", () => {
  it("accepts zero and null but rejects extra fields and invalid counts", () => {
    expect(isPublicUniqueUserCounts({ "24h": 0, "7d": null, "30d": 10 })).toBe(true);
    for (const invalid of [-1, 1.5, Infinity, "10", undefined]) {
      expect(isPublicUniqueUserCounts({ "24h": invalid, "7d": 1, "30d": 10 })).toBe(false);
    }
    expect(isPublicUniqueUserCounts({ ...EMPTY_UNIQUE_USER_COUNTS, privateData: "extra" })).toBe(false);
  });
});
