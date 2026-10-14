import { describe, expect, it } from "vitest";
import { normalizeRumQuantile, singleUniqueAggregateValue } from "./cloudflare-analytics-metrics";

describe("normalizeRumQuantile", () => {
  it("converts Cloudflare RUM timing quantiles from microseconds to milliseconds", () => {
    expect(normalizeRumQuantile(899_000, "milliseconds")).toBe(899);
  });

  it("preserves unitless scores and withholds Cloudflare's negative unavailable sentinel", () => {
    expect(normalizeRumQuantile(0.035, "unitless")).toBe(0.035);
    expect(normalizeRumQuantile(-1, "milliseconds")).toBeNull();
    expect(normalizeRumQuantile(null, "unitless")).toBeNull();
  });
});

describe("singleUniqueAggregateValue", () => {
  it("accepts a complete single aggregate and withholds grouped values instead of summing them", () => {
    expect(singleUniqueAggregateValue([159])).toBe(159);
    expect(singleUniqueAggregateValue([159, 80])).toBeNull();
    expect(singleUniqueAggregateValue([])).toBeNull();
  });
});
