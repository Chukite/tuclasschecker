export type RumQuantileUnit = "milliseconds" | "unitless";

export function normalizeRumQuantile(value: number | null | undefined, unit: RumQuantileUnit) {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) return null;
  return unit === "milliseconds" ? value / 1_000 : value;
}

export function singleUniqueAggregateValue(values: readonly (number | null)[]) {
  return values.length === 1 ? values[0] ?? null : null;
}
