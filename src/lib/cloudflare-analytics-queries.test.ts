import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildDiscoveryQuery,
  buildRumGroupsQuery,
  buildUniqueVisitorsFilter,
  buildUniqueVisitorsQuery,
} from "./cloudflare-analytics-queries";

describe("buildUniqueVisitorsQuery", () => {
  it("requests one zone-wide unique aggregate without grouping dimensions or visitor filters", () => {
    const query = buildUniqueVisitorsQuery("httpRequests1hGroups", 2);

    expect(query).toContain("rows: httpRequests1hGroups(");
    expect(query).toContain("limit: 2");
    expect(query).toContain("uniq { uniques }");
    expect(query).not.toContain("dimensions");
    expect(query).not.toContain("clientRequestHTTPHost");
    expect(query).not.toContain("requestSource");
    expect(query).not.toContain("bot");
  });

  it("uses only the requested UTC time boundaries for hourly and daily datasets", () => {
    expect(buildUniqueVisitorsFilter(
      "httpRequests1hGroups",
      "2026-10-09T10:00:00.000Z",
      "2026-10-10T10:00:00.000Z",
    )).toEqual({
      datetime_geq: "2026-10-09T10:00:00.000Z",
      datetime_lt: "2026-10-10T10:00:00.000Z",
    });
    expect(buildUniqueVisitorsFilter(
      "httpRequests1dGroups",
      "2026-10-03T00:00:00.000Z",
      "2026-10-10T00:00:00.000Z",
    )).toEqual({
      date_geq: "2026-10-03",
      date_lt: "2026-10-10",
    });
  });
});

describe("buildDiscoveryQuery", () => {
  it("discovers the legacy hourly and daily unique-IP datasets", () => {
    const query = buildDiscoveryQuery(false);

    expect(query).toContain("httpRequests1hGroups { enabled availableFields notOlderThan maxDuration maxPageSize maxNumberOfFields }");
    expect(query).toContain("httpRequests1dGroups { enabled availableFields notOlderThan maxDuration maxPageSize maxNumberOfFields }");
  });
});

describe("buildRumGroupsQuery", () => {
  it("queries the account RUM dataset with bounded, discovered fields", () => {
    const query = buildRumGroupsQuery({
      dimensions: ["requestPath", "countryName", "invalid-field"],
      includeCount: true,
      includeVisits: true,
      includeSampleInterval: true,
      limit: 25,
      orderBy: "count_DESC",
    });

    expect(query).toContain("accounts(filter: { accountTag: $accountTag })");
    expect(query).toContain("rumPageloadEventsAdaptiveGroups(");
    expect(query).toContain("AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject");
    expect(query).toContain("limit: 25");
    expect(query).toContain("orderBy: [count_DESC]");
    expect(query).toContain("sum { visits }");
    expect(query).toContain("avg { sampleInterval }");
    expect(query).toContain("dimensions { requestPath countryName }");
    expect(query).not.toContain("invalid-field");
  });

  it("queries account-scoped Web Vitals fields with the dataset's filter type", () => {
    const query = buildRumGroupsQuery({
      dataset: "rumWebVitalsEventsAdaptiveGroups",
      averages: ["sampleInterval"],
      quantiles: [
        "largestContentfulPaintP75",
        "interactionToNextPaintP75",
        "cumulativeLayoutShiftP75",
        "not-a-graphql-name!",
      ],
      includeCount: true,
      limit: 1,
    });

    expect(query).toContain("AccountRumWebVitalsEventsAdaptiveGroupsFilter_InputObject");
    expect(query).toContain("rows: rumWebVitalsEventsAdaptiveGroups(");
    expect(query).toContain("quantiles { largestContentfulPaintP75 interactionToNextPaintP75 cumulativeLayoutShiftP75 }");
    expect(query).toContain("avg { sampleInterval }");
    expect(query).not.toContain("not-a-graphql-name");
  });
});
