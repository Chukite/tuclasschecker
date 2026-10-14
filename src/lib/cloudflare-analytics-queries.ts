import "server-only";

const SETTINGS_FIELDS = [
  "enabled",
  "availableFields",
  "notOlderThan",
  "maxDuration",
  "maxPageSize",
  "maxNumberOfFields",
].join(" ");

export function buildDiscoveryQuery(includeAccount: boolean) {
  const accountDeclaration = includeAccount ? ", $accountTag: string" : "";
  const accountSelection = includeAccount
    ? [
      "accounts(filter: { accountTag: $accountTag }) {",
      "  settings {",
      "    rumPageloadEventsAdaptiveGroups { " + SETTINGS_FIELDS + " }",
      "    rumPerformanceEventsAdaptiveGroups { " + SETTINGS_FIELDS + " }",
      "    rumWebVitalsEventsAdaptiveGroups { " + SETTINGS_FIELDS + " }",
      "  }",
      "}",
    ].join("\n")
    : "";

  return [
    "query StatisticsDiscovery($zoneTag: string" + accountDeclaration + ") {",
    "  viewer {",
    "    zones(filter: { zoneTag: $zoneTag }) {",
    "      settings {",
    "        httpRequestsAdaptiveGroups { " + SETTINGS_FIELDS + " }",
    "        httpRequests1hGroups { " + SETTINGS_FIELDS + " }",
    "        httpRequests1dGroups { " + SETTINGS_FIELDS + " }",
    "      }",
    "    }",
    accountSelection,
    "  }",
    "  zoneSchema: __type(name: \"Zone\") {",
    "    fields {",
    "      name",
    "      args {",
    "        name",
    "        type { name kind ofType { name kind ofType { name kind } } }",
    "      }",
    "    }",
    "  }",
  "  filterSchema: __type(name: \"filter\") {",
  "    kind",
  "    inputFields { name }",
  "  }",
    "}",
  ].filter(Boolean).join("\n");
}

function graphQLNames(names: string[]) {
  return [...new Set(names)].filter((name) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name));
}

export type HttpQuerySelection = {
  dimensions?: string[];
  sums?: string[];
  averages?: string[];
  quantiles?: string[];
  includeCount?: boolean;
  limit: number;
  orderBy?: "count_DESC" | "sum_edgeResponseBytes_DESC";
};

export const RUM_DATASETS = [
  "rumPageloadEventsAdaptiveGroups",
  "rumPerformanceEventsAdaptiveGroups",
  "rumWebVitalsEventsAdaptiveGroups",
] as const;

export type RumDataset = (typeof RUM_DATASETS)[number];

export type UniqueVisitorsDataset = "httpRequests1hGroups" | "httpRequests1dGroups";

export function buildUniqueVisitorsQuery(dataset: UniqueVisitorsDataset, limit: number) {
  const boundedLimit = Math.max(1, Math.min(10_000, Math.floor(limit)));
  return [
    "query StatisticsUniqueVisitors($zoneTag: string, $filter: filter) {",
    "  viewer {",
    "    zones(filter: { zoneTag: $zoneTag }) {",
    "      rows: " + dataset + "(",
    "        filter: $filter",
    "        limit: " + boundedLimit,
    "      ) {",
    "        uniq { uniques }",
    "      }",
    "    }",
    "  }",
    "}",
  ].join("\n");
}

export function buildUniqueVisitorsFilter(
  dataset: UniqueVisitorsDataset,
  start: string,
  end: string,
) {
  return dataset === "httpRequests1dGroups"
    ? { date_geq: start.slice(0, 10), date_lt: end.slice(0, 10) }
    : { datetime_geq: start, datetime_lt: end };
}

const RUM_FILTER_TYPES: Record<RumDataset, string> = {
  rumPageloadEventsAdaptiveGroups: "AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject",
  rumPerformanceEventsAdaptiveGroups: "AccountRumPerformanceEventsAdaptiveGroupsFilter_InputObject",
  rumWebVitalsEventsAdaptiveGroups: "AccountRumWebVitalsEventsAdaptiveGroupsFilter_InputObject",
};

export type RumQuerySelection = {
  dataset?: RumDataset;
  dimensions?: string[];
  sums?: string[];
  averages?: string[];
  quantiles?: string[];
  includeCount?: boolean;
  includeVisits?: boolean;
  includeSampleInterval?: boolean;
  limit: number;
  orderBy?: "count_DESC";
};

export function buildHttpGroupsQuery(selection: HttpQuerySelection) {
  const fields: string[] = [];
  if (selection.includeCount) fields.push("count");

  const sums = graphQLNames(selection.sums || []);
  if (sums.length) fields.push("sum { " + sums.join(" ") + " }");

  const averages = graphQLNames(selection.averages || []);
  if (averages.length) fields.push("avg { " + averages.join(" ") + " }");

  const quantiles = graphQLNames(selection.quantiles || []);
  if (quantiles.length) fields.push("quantiles { " + quantiles.join(" ") + " }");

  const dimensions = graphQLNames(selection.dimensions || []);
  if (dimensions.length) fields.push("dimensions { " + dimensions.join(" ") + " }");

  const limit = Math.max(1, Math.min(10_000, Math.floor(selection.limit)));
  return [
    "query StatisticsHttpGroups($zoneTag: string, $filter: filter) {",
    "  viewer {",
    "    zones(filter: { zoneTag: $zoneTag }) {",
    "      rows: httpRequestsAdaptiveGroups(",
    "        filter: $filter",
    "        limit: " + limit,
    selection.orderBy ? "        orderBy: [" + selection.orderBy + "]" : "",
    "      ) {",
    fields.map((field) => "        " + field).join("\n"),
    "      }",
    "    }",
    "  }",
    "}",
  ].filter(Boolean).join("\n");
}

export function buildRumGroupsQuery(selection: RumQuerySelection) {
  const fields: string[] = [];
  if (selection.includeCount) fields.push("count");

  const sums = graphQLNames(selection.sums || (selection.includeVisits ? ["visits"] : []));
  if (sums.length) fields.push("sum { " + sums.join(" ") + " }");

  const averages = graphQLNames(selection.averages || (selection.includeSampleInterval ? ["sampleInterval"] : []));
  if (averages.length) fields.push("avg { " + averages.join(" ") + " }");

  const quantiles = graphQLNames(selection.quantiles || []);
  if (quantiles.length) fields.push("quantiles { " + quantiles.join(" ") + " }");

  const dimensions = graphQLNames(selection.dimensions || []);
  if (dimensions.length) fields.push("dimensions { " + dimensions.join(" ") + " }");

  const limit = Math.max(1, Math.min(10_000, Math.floor(selection.limit)));
  const dataset = selection.dataset || "rumPageloadEventsAdaptiveGroups";
  return [
    "query StatisticsRumGroups($accountTag: string, $filter: " + RUM_FILTER_TYPES[dataset] + ") {",
    "  viewer {",
    "    accounts(filter: { accountTag: $accountTag }) {",
    "      rows: " + dataset + "(",
    "        filter: $filter",
    "        limit: " + limit,
    selection.orderBy ? "        orderBy: [" + selection.orderBy + "]" : "",
    "      ) {",
    fields.map((field) => "        " + field).join("\n"),
    "      }",
    "    }",
    "  }",
    "}",
  ].filter(Boolean).join("\n");
}
