"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  isPublicUniqueUserCounts,
  UNIQUE_USER_PERIODS,
  type PublicUniqueUserCounts,
} from "@/lib/public-user-stats";
import styles from "./stats.module.css";

const numberFormat = new Intl.NumberFormat("en-US");
const REFRESH_MS = 60_000;

export default function UniqueUserCounts({
  initialCounts,
  pending = false,
}: {
  initialCounts: PublicUniqueUserCounts;
  pending?: boolean;
}) {
  const [counts, setCounts] = useState(initialCounts);

  useEffect(() => {
    if (pending) return;
    let controller: AbortController | null = null;
    let lastRefresh = Date.now();
    let disposed = false;

    const refresh = async () => {
      if (document.hidden || controller) return;
      controller = new AbortController();
      lastRefresh = Date.now();
      try {
        const response = await fetch("/api/stats", {
          cache: "no-store",
          credentials: "omit",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (!disposed && isPublicUniqueUserCounts(data)) setCounts(data);
      } catch {
        // Keep the last received counts during a connection failure.
      } finally {
        controller = null;
      }
    };
    const onVisibilityChange = () => {
      if (Date.now() - lastRefresh >= REFRESH_MS) void refresh();
    };
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pending]);

  return (
    <dl aria-busy={pending} aria-live="off" className={styles.counts}>
      {UNIQUE_USER_PERIODS.map(({ range, label }) => {
        const value = counts[range];
        const formatted = value === null ? "—" : numberFormat.format(value);
        return (
          <div className={styles.metric} key={range}>
            <dt className={styles.period}>{label}</dt>
            <dd
              className={styles.value}
              style={{ "--value-scale": Math.min(1, 6 / formatted.length) } as CSSProperties}
              title={value === null ? "Count unavailable" : undefined}
            >
              <span aria-label={value === null ? "Count unavailable" : undefined}>
                {formatted}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
