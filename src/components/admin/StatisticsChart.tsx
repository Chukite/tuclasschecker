"use client";

import type { AnalyticsMetricUnit, AnalyticsSeriesPoint } from "@/lib/cloudflare-analytics-types";
import styles from "./StatisticsDashboard.module.css";

type StatisticsChartProps = {
  title: string;
  points: AnalyticsSeriesPoint[];
  metricKey: string;
  unit: AnalyticsMetricUnit;
  language: "th" | "en";
  unavailableReason?: string;
  label?: string;
};

const WIDTH = 760;
const HEIGHT = 248;
const LEFT = 60;
const RIGHT = 18;
const TOP = 18;
const BOTTOM = 42;

function numberLabel(value: number, unit: AnalyticsMetricUnit, language: "th" | "en") {
  const locale = language === "th" ? "th-TH" : "en-US";
  if (unit === "bytes") {
    const suffixes = ["B", "KB", "MB", "GB", "TB"];
    let scaled = value;
    let index = 0;
    while (scaled >= 1024 && index < suffixes.length - 1) {
      scaled /= 1024;
      index += 1;
    }
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: index ? 1 : 0 }).format(scaled)} ${suffixes[index]}`;
  }
  return new Intl.NumberFormat(locale, { maximumFractionDigits: unit === "percent" ? 1 : 0 }).format(value);
}

function dateLabel(value: string, language: "th" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function StatisticsChart({
  title,
  points,
  metricKey,
  unit,
  language,
  unavailableReason,
  label,
}: StatisticsChartProps) {
  const values = points.map((point) => point.values[metricKey] ?? null);
  const measured = values.filter((value): value is number => value !== null && Number.isFinite(value));
  const hasData = measured.length > 0;
  const maximum = hasData ? Math.max(...measured, 1) : 1;
  const chartWidth = WIDTH - LEFT - RIGHT;
  const chartHeight = HEIGHT - TOP - BOTTOM;
  const coordinates = points.map((point, index) => {
    const value = values[index];
    return {
      point,
      value,
      x: LEFT + (points.length <= 1 ? chartWidth / 2 : (index / (points.length - 1)) * chartWidth),
      y: value === null ? null : TOP + chartHeight - (value / maximum) * chartHeight,
    };
  });
  const paths: string[] = [];
  let currentPath: string[] = [];
  for (const coordinate of coordinates) {
    if (coordinate.y === null) {
      if (currentPath.length > 1) paths.push(currentPath.join(" "));
      currentPath = [];
    } else {
      currentPath.push(`${currentPath.length ? "L" : "M"}${coordinate.x.toFixed(1)},${coordinate.y.toFixed(1)}`);
    }
  }
  if (currentPath.length > 1) paths.push(currentPath.join(" "));
  const labelText = label || (language === "th" ? "คำขอ" : "Requests");

  return (
    <section className={styles.chartPanel} aria-label={title}>
      <div className={styles.panelHeading}>
        <div><span>{language === "th" ? "แนวโน้มตามเวลา" : "TIME SERIES"}</span><h2>{title}</h2></div>
        <small>{language === "th" ? "เขตเวลาไทย (UTC+7)" : "Asia/Bangkok (UTC+7)"}</small>
      </div>
      {hasData ? (
        <div className={styles.chartViewport}>
          <svg className={styles.chartSvg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${title}, ${labelText}`}>
            {[0, 0.5, 1].map((fraction) => {
              const y = TOP + chartHeight - fraction * chartHeight;
              return (
                <g key={fraction}>
                  <line className={styles.chartGrid} x1={LEFT} x2={WIDTH - RIGHT} y1={y} y2={y} />
                  <text className={styles.chartAxis} x={LEFT - 10} y={y + 4} textAnchor="end">
                    {numberLabel(maximum * fraction, unit, language)}
                  </text>
                </g>
              );
            })}
            {paths.map((path, index) => <path key={index} d={path} className={styles.chartLine} />)}
            {coordinates.filter((coordinate) => coordinate.y !== null).map((coordinate) => (
              <circle key={coordinate.point.timestamp} className={styles.chartDot} cx={coordinate.x} cy={coordinate.y!} r="3.2" />
            ))}
            {points.length > 0 && <>
              <text className={styles.chartAxis} x={LEFT} y={HEIGHT - 10}>{dateLabel(points[0].timestamp, language)}</text>
              <text className={styles.chartAxis} x={WIDTH - RIGHT} y={HEIGHT - 10} textAnchor="end">{dateLabel(points[points.length - 1].timestamp, language)}</text>
            </>}
          </svg>
          <div className={styles.chartLegend}><i aria-hidden="true" />{labelText} <span>· {unit}</span></div>
        </div>
      ) : (
        <div className={styles.chartEmpty} role="status">
          <span aria-hidden="true">—</span>
          <p>{language === "th" ? "ยังไม่มีข้อมูลสำหรับช่วงนี้" : "No observations are available for this period."}</p>
          {unavailableReason && <small>{unavailableReason}</small>}
        </div>
      )}
      {hasData && <details className={styles.tableDetails}>
        <summary>{language === "th" ? "ดูข้อมูลในตาราง" : "View data table"}</summary>
        <div className={styles.tableScroll}>
          <table>
            <caption>{title}</caption>
            <thead><tr><th scope="col">{language === "th" ? "เวลา (ไทย)" : "Time (Bangkok)"}</th><th scope="col">{labelText} ({unit})</th></tr></thead>
            <tbody>{coordinates.map(({ point, value }) => <tr key={point.timestamp}>
              <th scope="row">{dateLabel(point.timestamp, language)}</th>
              <td>{value === null ? "—" : numberLabel(value, unit, language)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>}
    </section>
  );
}
