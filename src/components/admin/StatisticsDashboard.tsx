"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Database,
  Eye,
  Globe,
  Languages,
  LoaderCircle,
  RefreshCw,
  Server,
  ShieldAlert,
  Timer,
  Zap,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import type {
  AnalyticsBreakdownItem,
  AnalyticsMetric,
  AnalyticsMetricUnit,
  AnalyticsRange,
  AnalyticsResponse,
  AnalyticsSection,
  AnalyticsSectionData,
} from "@/lib/cloudflare-analytics-types";
import { ANALYTICS_RANGES, ANALYTICS_SECTIONS } from "@/lib/cloudflare-analytics-types";
import AdminAutoAuth from "./AdminAutoAuth";
import useAdminSession from "./useAdminSession";
import StatisticsChart from "./StatisticsChart";
import { MotionTabList } from "@/components/Motion";
import styles from "./StatisticsDashboard.module.css";

type Language = "th" | "en";
type StatisticsDashboardProps = { defaultHostname: string; hostnames: string[] };

const LANGUAGE_STORAGE_KEY = "tu-class-check-stastic-language";
const LANGUAGE_EVENT = "tu-class-check-stastic-language-change";
const LOCATION_EVENT = "tu-class-check-stastic-location-change";
const translations = {
  en: {
    eyebrow: "PRIVATE ANALYTICS · CLOUDFLARE EDGE",
    title: "Website statistics",
    back: "Back to admin",
    refresh: "Refresh data",
    refreshing: "Refreshing…",
    language: "ไทย",
    range: "Reporting period",
    host: "Application hostname",
    timezone: "All reporting windows use UTC buckets · timestamps shown in Asia/Bangkok",
    overview: "Overview",
    visitors: "Visitors",
    performance: "Performance",
    cache: "Cache",
    origin: "Origin",
    requests: "Edge requests",
    edgeVisits: "Edge visits",
    responseBytes: "Edge response bytes",
    cacheRate: "Strict cache hit rate",
    originP95: "Origin response p95",
    edgeErrors: "Edge HTTP 5xx rate",
    pageViews: "Browser page views",
    uniqueVisitors: "Unique visitors · whole zone",
    browserVisits: "Web Analytics visits",
    lcp: "LCP p75",
    inp: "INP p75",
    cls: "CLS p75",
    browserPageLoadP75: "Browser page load p75",
    browserPageLoadSamples: "Page-load samples",
    browserVitalsSamples: "Core Web Vitals samples",
    edgeTtfbP50: "Edge TTFB p50",
    edgeTtfbP95: "Edge TTFB p95",
    originAverage: "Origin response average",
    originRequests: "Requests with an origin response",
    originBytes: "Origin response bytes",
    originErrorRate: "Origin HTTP 5xx rate",
    cacheHitBytes: "Cache hit response bytes",
    cacheStatusRequests: "Requests by cache status",
    edgeStatuses: "Edge response status",
    originStatuses: "Origin response status",
    topPaths: "Most requested paths",
    countries: "Requests by country",
    topPages: "Most viewed pages",
    referrers: "Page views by referrer",
    browsers: "Page views by browser",
    deviceTypes: "Page views by device type",
    uncachedPaths: "Most requested uncached paths",
    traffic: "Edge requests over time",
    cacheTrend: "Strict cache hit rate over time",
    source: "Data source",
    lastFetched: "Fetched",
    reportWindow: "Reporting window",
    currentView: "Showing",
    status: "Data status",
    noSources: "No Cloudflare data source was available for this view.",
    loading: "Loading Cloudflare analytics…",
    login: "Your admin session has expired. Sign in again to continue.",
    apiError: "Cloudflare analytics could not be loaded.",
    setupTitle: "Analytics is not configured yet",
    setupBody: "Configure a read-only Cloudflare analytics token and server-side zone settings to enable this dashboard. No Cloudflare credentials are sent to your browser.",
    oldData: "The controls changed. The displayed figures are from the previously loaded view until the new request completes.",
    unavailable: "Unavailable",
    noData: "No observations for this period",
    values: "requests",
    edgePoint: "Cloudflare edge measurement",
    originPoint: "Cloudflare to upstream origin measurement",
    browserPoint: "Browser analytics measurement",
    pageViewDefinition: "Cloudflare Web Analytics page loads for the selected hostname and period.",
    browserVisitDefinition: "Entries from an external site or direct link; one visit can include multiple page views.",
    browserSamplesDefinition: "Page-view samples in the selected RUM dataset; these are not unique visitors.",
    uniqueVisitorDefinition: "Cloudflare's unique-IP estimate across every hostname and request source in the chukite.me zone; it is not specific to the selected site or a count of people.",
    visitorsNotice: "The unique-visitor estimate covers all hostnames and request sources in the chukite.me zone. Other visitor figures follow the selected hostname; 7- and 30-day unique totals use complete UTC calendar days.",
    bytesDefinition: "Response bytes served from cache (HIT only)",
    originDefinition: "Only requests with a nonzero origin response status are counted; this is not a complete origin request total.",
    edgeVisitDefinition: "Cloudflare edge-reported visits; this is not a browser page-view count.",
    cacheDefinition: "HIT requests divided by all scoped edge requests.",
    edgeErrorDefinition: "Edge response statuses of 500 and above, divided by scoped edge requests.",
    delayedData: "Some figures may be delayed because a data source could not be refreshed.",
    estimated: "Estimated / sampled",
    observed: "Observed",
    noBreakdown: "No breakdown data is available for this period.",
    showingTop: "Top results; these rows are not a whole-site total.",
    sectionSource: "This view combines the sources listed below.",
  },
  th: {
    eyebrow: "สถิติส่วนตัว · CLOUDFLARE EDGE",
    title: "สถิติเชิงลึกของเว็บไซต์",
    back: "กลับไปหน้าแอดมิน",
    refresh: "รีเฟรชข้อมูล",
    refreshing: "กำลังรีเฟรช…",
    language: "English",
    range: "ช่วงเวลารายงาน",
    host: "โดเมนเว็บไซต์",
    timezone: "ข้อมูลแบ่งช่วงเวลาแบบ UTC · เวลาแสดงเป็นเขตเอเชีย/กรุงเทพฯ",
    overview: "ภาพรวม",
    visitors: "ผู้เข้าชม",
    performance: "ประสิทธิภาพ",
    cache: "แคช",
    origin: "เซิร์ฟเวอร์ต้นทาง",
    requests: "คำขอผ่าน Cloudflare",
    edgeVisits: "การเข้าชมที่ Edge รายงาน",
    responseBytes: "ข้อมูลตอบกลับจาก Edge",
    cacheRate: "อัตราแคช HIT เท่านั้น",
    originP95: "เวลาตอบกลับต้นทาง p95",
    edgeErrors: "อัตรา HTTP 5xx ที่ Edge",
    pageViews: "การเปิดหน้าจากเบราว์เซอร์",
    uniqueVisitors: "ผู้เข้าชมไม่ซ้ำ · ทั้ง zone",
    browserVisits: "การเข้าชมจาก Web Analytics",
    topPages: "หน้าที่มีการเปิดมากที่สุด",
    referrers: "การเปิดหน้าแยกตามแหล่งที่มา",
    browsers: "การเปิดหน้าแยกตามเบราว์เซอร์",
    deviceTypes: "การเปิดหน้าแยกตามอุปกรณ์",
    lcp: "LCP p75",
    inp: "INP p75",
    cls: "CLS p75",
    browserPageLoadP75: "เวลาโหลดหน้าจากเบราว์เซอร์ p75",
    browserPageLoadSamples: "ตัวอย่างเวลาโหลดหน้า",
    browserVitalsSamples: "ตัวอย่าง Core Web Vitals",
    edgeTtfbP50: "Edge TTFB p50",
    edgeTtfbP95: "Edge TTFB p95",
    originAverage: "เวลาเฉลี่ยตอบกลับต้นทาง",
    originRequests: "คำขอที่มีการตอบกลับจากต้นทาง",
    originBytes: "ข้อมูลตอบกลับจากต้นทาง",
    originErrorRate: "อัตรา HTTP 5xx จากต้นทาง",
    cacheHitBytes: "ข้อมูลตอบกลับจากแคช HIT",
    cacheStatusRequests: "คำขอแยกตามสถานะแคช",
    edgeStatuses: "สถานะการตอบกลับจาก Edge",
    originStatuses: "สถานะการตอบกลับจากต้นทาง",
    topPaths: "เส้นทางที่ถูกร้องขอบ่อย",
    countries: "คำขอแยกตามประเทศ",
    uncachedPaths: "เส้นทางที่ถูกร้องขอบ่อยและไม่ได้แคช",
    traffic: "คำขอผ่าน Edge ตามเวลา",
    cacheTrend: "อัตราแคช HIT ตามเวลา",
    source: "แหล่งข้อมูล",
    lastFetched: "ดึงข้อมูลเมื่อ",
    reportWindow: "ช่วงเวลาข้อมูล",
    currentView: "กำลังแสดงข้อมูล",
    status: "สถานะข้อมูล",
    noSources: "ไม่มีแหล่งข้อมูล Cloudflare สำหรับมุมมองนี้",
    loading: "กำลังโหลดสถิติ Cloudflare…",
    login: "เซสชันแอดมินหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง",
    apiError: "ไม่สามารถโหลดสถิติ Cloudflare ได้",
    setupTitle: "ยังไม่ได้ตั้งค่าการวิเคราะห์",
    setupBody: "ตั้งค่า Cloudflare analytics token แบบอ่านอย่างเดียวและ zone ฝั่งเซิร์ฟเวอร์เพื่อเปิดใช้หน้านี้ ข้อมูลรับรอง Cloudflare จะไม่ถูกส่งไปยังเบราว์เซอร์",
    oldData: "กำลังเปลี่ยนตัวเลือก ข้อมูลที่แสดงยังมาจากมุมมองก่อนหน้าจนกว่าจะโหลดเสร็จ",
    unavailable: "ไม่มีข้อมูล",
    noData: "ไม่มีข้อมูลในช่วงเวลานี้",
    values: "คำขอ",
    edgePoint: "การวัดที่ Cloudflare Edge",
    originPoint: "การวัดจาก Cloudflare ไปยังเซิร์ฟเวอร์ต้นทาง",
    browserPoint: "การวัดจากเบราว์เซอร์",
    pageViewDefinition: "จำนวนการโหลดหน้าจาก Cloudflare Web Analytics สำหรับโฮสต์และช่วงเวลาที่เลือก",
    browserVisitDefinition: "การเข้าจากเว็บไซต์อื่นหรือลิงก์โดยตรง; หนึ่ง visit อาจมีหลายการเปิดหน้า",
    browserSamplesDefinition: "ตัวอย่างการเปิดหน้าจากชุดข้อมูล RUM ในช่วงเวลาที่เลือก ไม่ใช่จำนวนผู้เข้าชมที่ไม่ซ้ำ",
    uniqueVisitorDefinition: "ค่าประมาณ IP ที่ไม่ซ้ำจากทุกโฮสต์และทุกแหล่งคำขอใน zone chukite.me ไม่ได้จำกัดเฉพาะเว็บไซต์ที่เลือกและไม่ใช่จำนวนบุคคล",
    visitorsNotice: "ค่าประมาณผู้เข้าชมไม่ซ้ำครอบคลุมทุกโฮสต์และทุกแหล่งคำขอใน zone chukite.me ตัวเลขผู้เข้าชมอื่นจำกัดตามโฮสต์ที่เลือก ส่วนยอด 7 และ 30 วันใช้วันปฏิทิน UTC ที่ครบวันแล้ว",
    bytesDefinition: "จำนวนไบต์ของคำตอบที่ส่งจากแคช (สถานะ HIT เท่านั้น)",
    originDefinition: "นับเฉพาะคำขอที่มีสถานะตอบกลับจากต้นทางไม่เป็นศูนย์ ไม่ใช่ยอดคำขอต้นทางทั้งหมด",
    edgeVisitDefinition: "จำนวนการเข้าชมที่ Cloudflare Edge รายงาน ไม่ใช่จำนวนการเปิดหน้าจากเบราว์เซอร์",
    cacheDefinition: "จำนวนคำขอ HIT หารด้วยคำขอ Edge ทั้งหมดในโดเมนนี้",
    edgeErrorDefinition: "สถานะตอบกลับ Edge ตั้งแต่ 500 ขึ้นไป หารด้วยคำขอ Edge ในโดเมนนี้",
    delayedData: "ข้อมูลบางส่วนอาจล่าช้าเนื่องจากไม่สามารถดึงข้อมูลจากแหล่งข้อมูลได้",
    estimated: "ค่าประมาณ / อาจสุ่มตัวอย่าง",
    observed: "ค่าที่สังเกตได้",
    noBreakdown: "ไม่มีข้อมูลแจกแจงสำหรับช่วงเวลานี้",
    showingTop: "แสดงรายการยอดนิยม ไม่ใช่ยอดรวมทั้งเว็บไซต์",
    sectionSource: "มุมมองนี้รวบรวมข้อมูลจากแหล่งที่แสดงด้านล่าง",
  },
} satisfies Record<Language, Record<string, string>>;

const sectionOrder: AnalyticsSection[] = ["overview", "visitors", "performance", "cache", "origin"];
const rangeLabels: Record<Language, Record<AnalyticsRange, string>> = {
  en: { "24h": "Last 24 hours", "7d": "7 days", "30d": "30 days" },
  th: { "24h": "24 ชั่วโมง", "7d": "7 วัน", "30d": "30 วัน" },
};

function text(language: Language, key: keyof typeof translations.en) {
  return translations[language][key];
}

function displayNumber(value: number, language: Language, maximumFractionDigits = 0) {
  return new Intl.NumberFormat(language === "th" ? "th-TH" : "en-US", { maximumFractionDigits }).format(value);
}

function formatValue(value: number | null | undefined, unit: AnalyticsMetricUnit, language: Language) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (unit === "bytes") {
    const names = language === "th" ? ["ไบต์", "KB", "MB", "GB", "TB"] : ["B", "KB", "MB", "GB", "TB"];
    let scaled = value;
    let index = 0;
    while (scaled >= 1024 && index < names.length - 1) { scaled /= 1024; index += 1; }
    return `${displayNumber(scaled, language, index ? 1 : 0)} ${names[index]}`;
  }
  if (unit === "percent") return `${displayNumber(value, language, 2)}%`;
  if (unit === "milliseconds") return `${displayNumber(value, language, 0)} ms`;
  return displayNumber(value, language, unit === "events" || unit === "unitless" ? 2 : 0);
}

function formatDate(value: string, language: Language, includeTime = true) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

const reasonText: Partial<Record<string, Record<Language, string>>> = {
  integration_disabled: { en: "The server integration is disabled.", th: "ยังไม่ได้เปิดใช้ integration ฝั่งเซิร์ฟเวอร์" },
  missing_configuration: { en: "Cloudflare server settings are incomplete.", th: "การตั้งค่า Cloudflare ฝั่งเซิร์ฟเวอร์ไม่ครบ" },
  hostname_filter_unavailable: { en: "Cloudflare could not confirm hostname-level filtering.", th: "Cloudflare ไม่ยืนยันตัวกรองตามโดเมน" },
  request_source_filter_unavailable: { en: "Cloudflare could not confirm the client-request filter.", th: "Cloudflare ไม่ยืนยันตัวกรองคำขอจากผู้ใช้" },
  dataset_unavailable: { en: "This analytics dataset is not enabled for the zone.", th: "zone นี้ยังไม่เปิดใช้ชุดข้อมูลวิเคราะห์นี้" },
  range_unavailable: { en: "This reporting period is outside the available data window.", th: "ช่วงเวลานี้เกินขอบเขตข้อมูลที่มี" },
  source_request_failed: { en: "This data source could not be refreshed.", th: "ไม่สามารถดึงข้อมูลแหล่งนี้ได้" },
  browser_analytics_not_configured: { en: "No verified Cloudflare Web Analytics site mapping is configured.", th: "ยังไม่ได้ตั้งค่าการเชื่อมโยง Cloudflare Web Analytics กับเว็บไซต์นี้" },
  browser_dataset_not_connected: { en: "The Web Analytics site is mapped, but its dataset is not connected to this dashboard yet.", th: "เชื่อมโยง Web Analytics แล้ว แต่ยังไม่ได้เชื่อมชุดข้อมูลเข้ากับหน้านี้" },
  browser_performance_fields_unavailable: { en: "Cloudflare did not expose the required browser page-load fields.", th: "Cloudflare ไม่ได้เปิดเผยฟิลด์เวลาโหลดหน้าจากเบราว์เซอร์ที่จำเป็น" },
  browser_vitals_fields_unavailable: { en: "Cloudflare did not expose the required Core Web Vitals fields.", th: "Cloudflare ไม่ได้เปิดเผยฟิลด์ Core Web Vitals ที่จำเป็น" },
  browser_analytics_permission_required: { en: "The Cloudflare token needs Account Analytics: Read to query browser Web Analytics data.", th: "โทเค็น Cloudflare ต้องมีสิทธิ์ Account Analytics: Read เพื่ออ่านข้อมูล Web Analytics จากเบราว์เซอร์" },
  browser_dataset_unavailable: { en: "Cloudflare Web Analytics data is not available for this account or hostname.", th: "ไม่มีข้อมูล Cloudflare Web Analytics สำหรับบัญชีหรือโฮสต์นี้" },
  unique_visitor_metric_unavailable: { en: "Cloudflare's whole-zone unique-IP estimate is unavailable.", th: "ไม่มีค่าประมาณ IP ไม่ซ้ำทั้ง zone จาก Cloudflare" },
  unique_result_grouped: { en: "Cloudflare returned grouped unique counts, so a range total cannot be calculated without double-counting.", th: "Cloudflare ส่งจำนวน IP ไม่ซ้ำแบบแยกกลุ่ม จึงคำนวณยอดช่วงเวลาโดยไม่ให้นับซ้ำไม่ได้" },
  timing_unavailable: { en: "Cloudflare did not expose a supported timing field for this zone.", th: "Cloudflare ไม่เปิดเผยฟิลด์เวลาใน zone นี้" },
  metric_fields_unavailable: { en: "The required fields are not available to this token.", th: "token นี้ไม่มีสิทธิ์อ่านฟิลด์ที่จำเป็น" },
  result_truncated: { en: "Cloudflare returned an incomplete result; this total is withheld.", th: "ผลลัพธ์จาก Cloudflare ไม่ครบ จึงไม่แสดงยอดรวม" },
  metric_unavailable: { en: "The metric is unavailable for this source and period.", th: "ไม่มีตัวชี้วัดนี้จากแหล่งข้อมูลในช่วงนี้" },
  partial_source_failure: { en: "One or more sources failed; available results are still shown.", th: "มีแหล่งข้อมูลบางส่วนผิดพลาด จะแสดงข้อมูลที่ยังใช้ได้" },
};

function reasonLabel(reason: string | undefined, language: Language) {
  if (!reason) return "";
  if (reasonText[reason]) return reasonText[reason]![language];
  return reason.replace(/_/g, " ");
}

function sourceLabel(id: string, language: Language) {
  const labels: Record<string, Record<Language, string>> = {
    traffic: { en: "HTTP edge traffic", th: "ทราฟฟิก HTTP ที่ Edge" },
    zoneUniqueVisitors: { en: "Cloudflare unique IPs · whole zone", th: "IP ไม่ซ้ำจาก Cloudflare · ทั้ง zone" },
    edgeStatus: { en: "Edge HTTP status", th: "สถานะ HTTP ที่ Edge" },
    cacheStatus: { en: "Edge cache status", th: "สถานะแคชที่ Edge" },
    originStatus: { en: "Origin HTTP status", th: "สถานะ HTTP จากต้นทาง" },
    timing: { en: "Edge and origin timing", th: "เวลาตอบสนอง Edge และต้นทาง" },
    topPaths: { en: "Requested paths", th: "เส้นทางที่ถูกร้องขอ" },
    countries: { en: "Client countries", th: "ประเทศของผู้ใช้" },
    browserSummary: { en: "Cloudflare Web Analytics RUM", th: "Cloudflare Web Analytics RUM" },
    browserPageLoad: { en: "Web Analytics page-load performance", th: "ประสิทธิภาพเวลาโหลดหน้าจาก Web Analytics" },
    browserVitals: { en: "Web Analytics Core Web Vitals", th: "Core Web Vitals จาก Web Analytics" },
    browserPages: { en: "Web Analytics page views", th: "จำนวนการเปิดหน้าจาก Web Analytics" },
    browserCountries: { en: "Web Analytics countries", th: "ประเทศจาก Web Analytics" },
    browserReferrers: { en: "Web Analytics referrers", th: "แหล่งที่มาจาก Web Analytics" },
    browserBrowsers: { en: "Web Analytics browsers", th: "เบราว์เซอร์จาก Web Analytics" },
    browserDevices: { en: "Web Analytics device types", th: "ประเภทอุปกรณ์จาก Web Analytics" },
    cacheTrend: { en: "Cache trend", th: "แนวโน้มแคช" },
    uncachedPaths: { en: "Uncached paths", th: "เส้นทางที่ไม่ได้แคช" },
  };
  return labels[id]?.[language] || id;
}

function statusLabel(section: AnalyticsSectionData, language: Language) {
  const labels: Partial<Record<AnalyticsSectionData["status"], Record<Language, string>>> = {
    ok: { en: "Available", th: "พร้อมใช้งาน" },
    empty: { en: "No observations", th: "ไม่มีข้อมูลที่สังเกตได้" },
    unsupported: { en: "Some metrics unavailable", th: "บางตัวชี้วัดไม่มีข้อมูล" },
    not_configured: { en: "Not configured", th: "ยังไม่ได้ตั้งค่า" },
    error: { en: "Source error", th: "แหล่งข้อมูลผิดพลาด" },
  };
  return labels[section.status]?.[language] || "";
}

function MetricCard({
  title,
  metric,
  language,
  definition,
}: {
  title: string;
  metric?: AnalyticsMetric;
  language: Language;
  definition?: string;
}) {
  const unavailable = metric?.value === null || metric?.value === undefined;
  const detail = unavailable
    ? reasonLabel(metric?.reason, language) || text(language, "unavailable")
    : [definition || text(language, metric?.quality === "estimated" ? "estimated" : "observed"), metric?.quality === "estimated" ? text(language, "estimated") : ""]
      .filter(Boolean)
      .join(" · ");
  return (
    <article className={`${styles.metricCard} ${unavailable ? styles.metricUnavailable : ""}`}>
      <span className={styles.metricLabel}>{title}</span>
      <strong>{formatValue(metric?.value, metric?.unit || "events", language)}</strong>
      <p>{detail}</p>
      {metric?.note && <small>{reasonLabel(metric.note, language)}</small>}
    </article>
  );
}

function BreakdownPanel({
  title,
  rows,
  language,
  unit = "requests",
  hint,
}: {
  title: string;
  rows?: AnalyticsBreakdownItem[];
  language: Language;
  unit?: AnalyticsMetricUnit;
  hint?: string;
}) {
  const visibleRows = rows?.slice(0, 10) || [];
  return (
    <section className={styles.breakdownPanel}>
      <div className={styles.panelHeading}><div><span>{language === "th" ? "แจกแจงข้อมูล" : "BREAKDOWN"}</span><h2>{title}</h2></div></div>
      {visibleRows.length ? <>
        <ol className={styles.breakdownList}>{visibleRows.map((row, index) => <li key={`${row.label}-${index}`}>
          <span className={styles.breakdownRank}>{String(index + 1).padStart(2, "0")}</span>
          <span className={styles.breakdownName} title={row.label}>{row.label || (language === "th" ? "ไม่ทราบ" : "Unknown")}</span>
          <strong>{formatValue(row.value, row.unit || unit, language)}</strong>
        </li>)}</ol>
        {hint && <p className={styles.panelHint}>{hint}</p>}
      </> : <p className={styles.noBreakdown}>{text(language, "noBreakdown")}</p>}
    </section>
  );
}

function queryValues(search: string, hostnames: string[], fallbackHost: string) {
  const params = new URLSearchParams(search);
  const sectionValue = params.get("section") as AnalyticsSection | null;
  const rangeValue = params.get("range") as AnalyticsRange | null;
  return {
    section: sectionValue && ANALYTICS_SECTIONS.includes(sectionValue) ? sectionValue : "overview",
    range: rangeValue && ANALYTICS_RANGES.includes(rangeValue) ? rangeValue : "24h",
    hostname: hostnames.includes(params.get("hostname") || "") ? params.get("hostname")! : fallbackHost,
  };
}

function setLocationQuery(range: AnalyticsRange, section: AnalyticsSection, hostname: string) {
  const params = new URLSearchParams({ range, section, hostname });
  window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  window.dispatchEvent(new Event(LOCATION_EVENT));
}

function subscribeToLocation(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(LOCATION_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(LOCATION_EVENT, onChange);
  };
}

function getLocationSearch() {
  return window.location.search;
}

function subscribeToLanguage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LANGUAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LANGUAGE_EVENT, onChange);
  };
}

let activeLanguage: Language = "th";

function getLanguageSnapshot(): Language {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === "en" || stored === "th") return stored;
  } catch { /* Use the in-memory display preference. */ }
  return activeLanguage;
}

export default function StatisticsDashboard({ defaultHostname, hostnames }: StatisticsDashboardProps) {
  const [language, setLanguage] = useLanguage();
  const { expired, expire } = useAdminSession();
  const safeHostnames = useMemo(() => hostnames.length ? hostnames : [defaultHostname], [defaultHostname, hostnames]);
  const locationSearch = useSyncExternalStore(subscribeToLocation, getLocationSearch, () => "");
  const { section, range, hostname } = useMemo(
    () => queryValues(locationSearch, safeHostnames, defaultHostname),
    [defaultHostname, locationSearch, safeHostnames],
  );
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshCounter, setRefreshCounter] = useState(0);

  useEffect(() => {
    if (expired) return;
    const controller = new AbortController();
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ range, hostname, section });
        const response = await fetch(`/api/admin/analytics?${params}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (response.status === 404 || response.status === 401 || response.status === 403) {
          if (!active) return;
          setData(null);
          expire();
          return;
        }
        const result = await response.json().catch(() => null) as (AnalyticsResponse & { error?: string }) | null;
        if (!response.ok) throw new Error(result?.error || "analytics_upstream_failure");
        if (active && result && result.schemaVersion === 1) setData(result);
        else if (active) throw new Error("invalid_analytics_response");
      } catch (requestError) {
        if (!active || (requestError instanceof DOMException && requestError.name === "AbortError")) return;
        setError(requestError instanceof Error ? requestError.message : "analytics_upstream_failure");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; controller.abort(); };
  }, [expire, expired, hostname, range, refreshCounter, section]);

  useEffect(() => {
    const params = new URLSearchParams(locationSearch);
    if (params.get("range") !== range || params.get("section") !== section || params.get("hostname") !== hostname) {
      setLocationQuery(range, section, hostname);
    }
  }, [hostname, locationSearch, range, section]);

  useEffect(() => {
    if (typeof document !== "undefined") document.title = `${text(language, "title")} | TU Class Check`;
  }, [language]);

  const setSection = useCallback((next: AnalyticsSection) => setLocationQuery(range, next, hostname), [hostname, range]);
  const updateSection = setSection;
  const selectedData = data?.sections[section];
  const currentTexts = translations[language];
  const overallCards: Array<{ key: string; metric: AnalyticsMetric | undefined; definition?: string }> = [
    { key: "edgeVisits", metric: data?.sections.overview.metrics.edgeVisits, definition: text(language, "edgeVisitDefinition") },
    { key: "requests", metric: data?.sections.overview.metrics.requests, definition: text(language, "edgePoint") },
    { key: "responseBytes", metric: data?.sections.overview.metrics.responseBytes, definition: text(language, "edgePoint") },
    { key: "cacheRate", metric: data?.sections.overview.metrics.strictCacheHitRate, definition: text(language, "cacheDefinition") },
    { key: "originP95", metric: data?.sections.overview.metrics.originResponseP95, definition: text(language, "originPoint") },
    { key: "edgeErrors", metric: data?.sections.overview.metrics.edge5xxRate, definition: text(language, "edgeErrorDefinition") },
  ];

  if (expired) return <AdminAutoAuth destination="/stastic" />;

  return (
    <main className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brand}><span className={styles.brandMark}><BarChart3 size={19} /></span><div><span>{currentTexts.eyebrow}</span><strong>TU CLASS CHECK <i>·</i> ANALYTICS</strong></div></div>
        <div className={styles.topActions}>
          <Link href="/admin" className={styles.backLink}><ArrowLeft size={15} />{currentTexts.back}</Link>
          <button className={styles.languageButton} type="button" onClick={() => setLanguage(language === "th" ? "en" : "th")} aria-label={language === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}><Languages size={15} />{currentTexts.language}</button>
          <ThemeToggle language={language} />
        </div>
      </header>

      <div className={styles.content}>
        <section className={styles.headingBlock}>
          <div><span className={styles.kicker}><i />{currentTexts.eyebrow}</span><h1>{currentTexts.title}</h1><p>{currentTexts.timezone}</p></div>
          <div className={styles.lastUpdated}>
            {data ? <><span>{currentTexts.reportWindow}</span><strong>{formatDate(data.window.start, language)} — {formatDate(data.window.end, language)}</strong><small>{currentTexts.currentView}: {rangeLabels[language][data.range]} · {data.hostname}</small></> : <><span>{currentTexts.status}</span><strong>{loading ? currentTexts.loading : currentTexts.noSources}</strong></>}
          </div>
        </section>

        <section className={styles.controls} aria-label={language === "th" ? "ตัวเลือกสถิติ" : "Statistics controls"}>
          <label className={styles.controlField}><span><Globe size={14} />{currentTexts.host}</span><select value={hostname} onChange={(event) => setLocationQuery(range, section, event.target.value)}>{safeHostnames.map((host) => <option key={host} value={host}>{host}</option>)}</select></label>
          <fieldset className={styles.rangeGroup}>
            <legend>{currentTexts.range}</legend>
            {ANALYTICS_RANGES.map((value) => {
              const available = data?.availableRanges[value];
              return <button key={value} className={range === value ? styles.selectedRange : ""} type="button" onClick={() => setLocationQuery(value, section, hostname)} aria-pressed={range === value} disabled={Boolean(available && !available.available)} title={available?.reason ? reasonLabel(available.reason, language) : undefined}>{rangeLabels[language][value]}</button>;
            })}
          </fieldset>
          <button className={styles.refreshButton} type="button" onClick={() => setRefreshCounter((count) => count + 1)} disabled={loading} aria-label={currentTexts.refresh}>
            <RefreshCw className={loading ? styles.spinning : ""} size={16} />{loading ? currentTexts.refreshing : currentTexts.refresh}
          </button>
        </section>

        {error && <div className={styles.errorNotice} role="alert"><ShieldAlert size={17} /><span>{reasonLabel(error, language) || currentTexts.apiError}</span></div>}
        {data && data.hostname === hostname && data.range === range && data.section !== section && loading && <div className={styles.loadingNotice} role="status"><LoaderCircle className={styles.spinning} size={16} />{currentTexts.loading}</div>}
        {data && (data.hostname !== hostname || data.range !== range) && <div className={styles.loadingNotice} role="status"><LoaderCircle className={styles.spinning} size={16} />{currentTexts.oldData}</div>}

        {data?.sections.overview.status === "not_configured" && <section className={styles.setupNotice}>
          <span><Database size={18} /></span><div><h2>{currentTexts.setupTitle}</h2><p>{currentTexts.setupBody}</p></div>
        </section>}

        <MotionTabList className={styles.tablist} indicatorClassName={styles.tabIndicator} value={section} role="tablist" aria-label={language === "th" ? "หมวดหมู่สถิติ" : "Statistics categories"}>
          {sectionOrder.map((key) => <button key={key} id={`tab-${key}`} role="tab" aria-controls="panel-${key}" aria-selected={section === key} className={section === key ? styles.activeTab : ""} onClick={() => updateSection(key)} type="button">{currentTexts[key]}</button>)}
          {loading && <span className={styles.tabLoading}><LoaderCircle className={styles.spinning} size={14} />{currentTexts.refreshing}</span>}
        </MotionTabList>

        <section className={styles.tabPanel} id={`panel-${section}`} key={section} role="tabpanel" aria-labelledby={`tab-${section}`} aria-busy={loading}>
          {selectedData?.status === "stale" && <div className={styles.staleNotice} role="status"><Activity size={16} />{text(language, "delayedData")}</div>}
          {selectedData?.status === "error" && <div className={styles.errorNotice} role="status"><ShieldAlert size={16} />{selectedData.reason ? reasonLabel(selectedData.reason, language) : currentTexts.apiError}</div>}
          {selectedData?.status === "unsupported" && selectedData.reason && <div className={styles.infoNotice}><Activity size={16} />{reasonLabel(selectedData.reason, language)}</div>}
          {selectedData?.notices.filter((notice) => notice !== "stale_data").map((notice) => <div className={styles.infoNotice} key={notice}><Activity size={16} />{reasonLabel(notice, language)}</div>)}

          {section === "overview" && <>
            <div className={styles.metricGrid}>{overallCards.map((card) => <MetricCard key={card.key} title={currentTexts[card.key as keyof typeof currentTexts]} metric={card.metric} language={language} definition={card.definition} />)}</div>
            <StatisticsChart title={currentTexts.traffic} points={data?.sections.overview.series || []} metricKey="requests" unit="requests" label={currentTexts.values} language={language} unavailableReason={reasonLabel(data?.sections.overview.metrics.requests?.reason, language)} />
            <div className={styles.panelGrid}>
              <BreakdownPanel title={currentTexts.edgeStatuses} rows={data?.sections.overview.breakdowns.edgeStatuses} language={language} />
              <section className={styles.sourcePanel}><div className={styles.panelHeading}><div><span>{language === "th" ? "ความครอบคลุม" : "COVERAGE"}</span><h2>{currentTexts.source}</h2></div>{selectedData?.status !== "stale" && <span className={styles.statusPill} data-status={selectedData?.status}>{selectedData ? statusLabel(selectedData, language) : currentTexts.unavailable}</span>}</div><p>{currentTexts.sectionSource}</p><SourceList sources={selectedData?.sources || []} language={language} /></section>
            </div>
          </>}

          {section === "visitors" && <>
            <div className={[styles.metricGrid, styles.visitorsMetricGrid].join(" ")}>{[
              { key: "edgeVisits", metric: data?.sections.visitors.metrics.edgeVisits, definition: text(language, "edgeVisitDefinition") },
              { key: "pageViews", metric: data?.sections.visitors.metrics.pageViews, definition: text(language, "pageViewDefinition") },
              { key: "browserVisits", metric: data?.sections.visitors.metrics.browserVisits, definition: text(language, "browserVisitDefinition") },
              { key: "uniqueVisitors", metric: data?.sections.visitors.metrics.uniqueVisitors, definition: text(language, "uniqueVisitorDefinition") },
            ].map(({ key, metric, definition }) => <MetricCard key={key} title={currentTexts[key as keyof typeof currentTexts]} metric={metric} language={language} definition={definition} />)}</div>
            <div className={styles.infoNotice}><Eye size={16} /><span>{text(language, "visitorsNotice")}</span></div>
            <div className={styles.panelGrid}>
              <BreakdownPanel title={currentTexts.topPages} rows={data?.sections.visitors.breakdowns.topRequestedPaths} language={language} hint={text(language, "showingTop")} />
              <BreakdownPanel title={currentTexts.countries} rows={data?.sections.visitors.breakdowns.countries} language={language} hint={text(language, "showingTop")} />
              <BreakdownPanel title={currentTexts.browsers} rows={data?.sections.visitors.breakdowns.browsers} language={language} hint={text(language, "showingTop")} />
              <BreakdownPanel title={currentTexts.deviceTypes} rows={data?.sections.visitors.breakdowns.deviceTypes} language={language} hint={text(language, "showingTop")} />
              <BreakdownPanel title={currentTexts.referrers} rows={data?.sections.visitors.breakdowns.referrers} language={language} hint={text(language, "showingTop")} />
            </div>
          </>}

          {section === "performance" && <>
            <div className={styles.metricGrid}>{[
              { key: "edgeTtfbP50", metric: data?.sections.performance.metrics.edgeTtfbP50, definition: text(language, "edgePoint") },
              { key: "edgeTtfbP95", metric: data?.sections.performance.metrics.edgeTtfbP95, definition: text(language, "edgePoint") },
              { key: "originP95", metric: data?.sections.performance.metrics.originResponseP95, definition: text(language, "originPoint") },
              { key: "originAverage", metric: data?.sections.performance.metrics.originResponseAverage, definition: text(language, "originPoint") },
              { key: "browserPageLoadP75", metric: data?.sections.performance.metrics.browserPageLoadP75, definition: text(language, "browserPoint") },
              { key: "lcp", metric: data?.sections.performance.metrics.lcpP75, definition: text(language, "browserPoint") },
              { key: "inp", metric: data?.sections.performance.metrics.inpP75, definition: text(language, "browserPoint") },
              { key: "cls", metric: data?.sections.performance.metrics.clsP75, definition: language === "th" ? "คะแนนแบบไม่มีหน่วยจาก Web Analytics" : "Unitless score from Web Analytics" },
              { key: "browserPageLoadSamples", metric: data?.sections.performance.metrics.browserPageLoadSamples, definition: text(language, "browserSamplesDefinition") },
              { key: "browserVitalsSamples", metric: data?.sections.performance.metrics.browserVitalsSamples, definition: text(language, "browserSamplesDefinition") },
            ].map(({ key, metric, definition }) => <MetricCard key={key} title={currentTexts[key as keyof typeof currentTexts]} metric={metric} language={language} definition={definition} />)}</div>
            <div className={styles.panelGrid}>
              <section className={styles.definitionPanel}><Zap size={19} /><h2>{currentTexts.edgeTtfbP95}</h2><p>{language === "th" ? "เปอร์เซ็นไทล์ของทั้งช่วงเวลาที่เลือก วัดที่ Cloudflare Edge ก่อนส่งคำตอบถึงผู้ใช้" : "Full-window percentiles for the selected period, measured at the Cloudflare edge before the response reaches the user."}</p></section>
              <section className={styles.definitionPanel}><Timer size={19} /><h2>{currentTexts.originP95}</h2><p>{language === "th" ? "เปอร์เซ็นไทล์ของทั้งช่วงเวลาที่เลือก วัดเวลาตอบกลับจากเซิร์ฟเวอร์ต้นทาง ไม่ใช่เวลารอทั้งหมดของผู้ใช้" : "Full-window percentiles for the selected period, measuring the upstream origin response rather than the full time a user waits."}</p></section>
            </div>
          </>}

          {section === "cache" && <>
            <div className={styles.metricGrid}>{[
              { key: "cacheRate", metric: data?.sections.cache.metrics.strictCacheHitRate, definition: text(language, "cacheDefinition") },
              { key: "cacheHitBytes", metric: data?.sections.cache.metrics.cacheHitResponseBytes, definition: text(language, "bytesDefinition") },
              { key: "cacheStatusRequests", metric: data?.sections.cache.metrics.cacheStatusRequests, definition: text(language, "edgePoint") },
            ].map(({ key, metric, definition }) => <MetricCard key={key} title={currentTexts[key as keyof typeof currentTexts]} metric={metric} language={language} definition={definition} />)}</div>
            <StatisticsChart title={currentTexts.cacheTrend} points={data?.sections.cache.series || []} metricKey="cacheHitRate" unit="percent" label={currentTexts.cacheRate} language={language} unavailableReason={reasonLabel(data?.sections.cache.metrics.strictCacheHitRate?.reason, language)} />
            <div className={styles.panelGrid}>
              <BreakdownPanel title={currentTexts.cacheStatusRequests} rows={data?.sections.cache.breakdowns.statuses} language={language} />
              <BreakdownPanel title={currentTexts.uncachedPaths} rows={data?.sections.cache.breakdowns.topUncachedPaths} language={language} hint={text(language, "showingTop")} />
            </div>
          </>}

          {section === "origin" && <>
            <div className={styles.metricGrid}>{[
              { key: "originRequests", metric: data?.sections.origin.metrics.requestsWithOriginResponse, definition: text(language, "originDefinition") },
              { key: "originBytes", metric: data?.sections.origin.metrics.originResponseBytes, definition: text(language, "originPoint") },
              { key: "originErrorRate", metric: data?.sections.origin.metrics.originHttp5xxRate, definition: text(language, "originDefinition") },
              { key: "originP95", metric: data?.sections.origin.metrics.originResponseP95, definition: text(language, "originPoint") },
              { key: "originAverage", metric: data?.sections.origin.metrics.originResponseAverage, definition: text(language, "originPoint") },
            ].map(({ key, metric, definition }) => <MetricCard key={key} title={currentTexts[key as keyof typeof currentTexts]} metric={metric} language={language} definition={definition} />)}</div>
            <div className={styles.infoNotice}><Server size={16} /><span>{text(language, "originDefinition")}</span></div>
            <div className={styles.panelGrid}>
              <BreakdownPanel title={currentTexts.originStatuses} rows={data?.sections.origin.breakdowns.statuses} language={language} />
              <section className={styles.definitionPanel}><Timer size={19} /><h2>{currentTexts.originP95}</h2><p>{text(language, "originPoint")}. {language === "th" ? "ค่านี้ไม่ใช่เวลาประมวลผลของแอป ฐานข้อมูล หรือเวลารอทั้งหมดของผู้ใช้" : "This does not measure app CPU, database latency, or the full time a student waits."}</p></section>
            </div>
          </>}

          <SourceFooter section={selectedData} language={language} visible={section !== "overview"} />
        </section>
      </div>
      <footer className={styles.footer}><span><Zap size={13} />{currentTexts.eyebrow}</span><span>{data ? `${currentTexts.lastFetched}: ${formatDate(data.generatedAt, language)}` : currentTexts.status}</span></footer>
    </main>
  );
}

function useLanguage(): readonly [Language, (language: Language) => void] {
  const language = useSyncExternalStore<Language>(subscribeToLanguage, getLanguageSnapshot, () => "th");
  const setLanguage = useCallback((next: Language) => {
    activeLanguage = next;
    try { window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* Keep the in-memory choice. */ }
    window.dispatchEvent(new Event(LANGUAGE_EVENT));
  }, []);
  return [language, setLanguage] as const;
}

function SourceList({ sources, language }: { sources: AnalyticsSectionData["sources"]; language: Language }) {
  if (!sources.length) return <p className={styles.noSources}>{text(language, "noSources")}</p>;
  return <ul className={styles.sourceList}>{sources.map((source) => <li key={`${source.id}-${source.fetchedAt}`}>
    <div className={styles.sourceInfo}>
      <span>{sourceLabel(source.id, language)}</span>
      <small>{source.dataset} · {formatDate(source.windowStart, language)} — {formatDate(source.windowEnd, language)}{source.sampleInterval && source.sampleInterval > 1 ? ` · ${text(language, "estimated")}` : ""}</small>
    </div>
    <time dateTime={source.fetchedAt}>{formatDate(source.fetchedAt, language)}</time>
  </li>)}</ul>;
}

function SourceFooter({ section, language, visible }: { section?: AnalyticsSectionData; language: Language; visible: boolean }) {
  if (!visible) return null;
  return <section className={styles.sourcePanel}>
    <div className={styles.panelHeading}><div><span>{language === "th" ? "สถานะแหล่งข้อมูล" : "SOURCE STATUS"}</span><h2>{text(language, "source")}</h2></div></div>
    <SourceList sources={section?.sources || []} language={language} />
  </section>;
}
