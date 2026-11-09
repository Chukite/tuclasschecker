"use client";

import { useState } from "react";
import { BarChart3, BookOpen, CalendarDays, GraduationCap, LoaderCircle, RefreshCw, Users } from "lucide-react";
import type { PlannerAnalytics, PlannerRanking } from "@/lib/planner-analytics-types";
import styles from "./PlannerInsights.module.css";

const integer = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

function RankingChart({ title, description, rows, denominator, unit, tone = "red", limit = 8 }: {
  title: string;
  description: string;
  rows: PlannerRanking[];
  denominator: number;
  unit: string;
  tone?: "red" | "green" | "gold";
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? rows : rows.slice(0, limit);
  const maximum = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className={styles.chart} aria-label={title}>
      <header><h3>{title}</h3><p>{description}</p></header>
      {rows.length ? <ol className={styles.rankings}>
        {visible.map((row) => <li key={row.id}>
          <div className={styles.rankLabel}><div><strong>{row.label}</strong>{row.detail && <span>{row.detail}</span>}</div><div className={styles.value}><b>{integer.format(row.count)} <small>{unit}</small></b><small>{percent.format(denominator ? row.count / denominator : 0)}</small></div></div>
          <div aria-hidden="true" className={styles.track}><span className={styles[tone]} style={{ width: `${row.count / maximum * 100}%` }} /></div>
        </li>)}
      </ol> : <p className={styles.empty}>No saved data yet.</p>}
      {rows.length > limit && <button className={styles.textButton} onClick={() => setExpanded(!expanded)} type="button">{expanded ? "Show fewer" : `Show all ${integer.format(rows.length)}`}</button>}
    </section>
  );
}

function SaveActivity({ rows }: { rows: PlannerAnalytics["latestSaves"] }) {
  const maximum = Math.max(1, ...rows.map((row) => row.count));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const dateLabel = (value: string) => new Date(`${value}T00:00:00+07:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
  return <section aria-label="Recent planning activity" className={styles.chart}>
    <header><h3>Recent planning activity</h3><p>{integer.format(total)} sampled plans last saved in the past 14 days · Bangkok time</p></header>
    <div className={styles.activity} role="img" aria-label={rows.map((row) => `${dateLabel(row.date)}: ${row.count} plans`).join("; ")}>
      {rows.map((row, index) => <div className={styles.day} key={row.date} title={`${dateLabel(row.date)}: ${row.count} plans`}>
        <b>{row.count || ""}</b><div className={styles.dayTrack}><span style={{ height: `${row.count / maximum * 100}%` }} /></div><small>{index === 0 || index === rows.length - 1 || index === 6 ? dateLabel(row.date) : ""}</small>
      </div>)}
    </div>
    <p className={styles.footnote}>Each plan appears on its most recent save date. This shows saved snapshots, not every edit.</p>
    <details className={styles.dataTable}><summary>View daily counts</summary><table><caption>Most recent save dates in sampled cloud plans</caption><thead><tr><th scope="col">Date (Bangkok)</th><th scope="col">Plans</th></tr></thead><tbody>{rows.map((row) => <tr key={row.date}><th scope="row">{dateLabel(row.date)}</th><td>{row.count}</td></tr>)}</tbody></table></details>
  </section>;
}

type Props = {
  data: PlannerAnalytics | null;
  loading: boolean;
  error: string;
  onReload: () => void;
};

export default function PlannerInsights({ data, loading, error, onReload }: Props) {
  return <section className={styles.insights} aria-label="Planner insights" aria-busy={loading}>
    <header className={styles.heading}>
      <div><small>STUDENT PLANNING</small><h2><BarChart3 size={23} aria-hidden="true" />Planner insights</h2><p>What students are planning and who is using the app.</p></div>
      <span className={styles.cacheBadge}>Daily snapshot</span>
    </header>
    {error ? <div className={styles.notice} role="alert"><span>{error}</span><button className={styles.textButton} disabled={loading} onClick={onReload} type="button"><RefreshCw size={14} aria-hidden="true" />Retry insights</button></div> : null}
    {!data && loading ? <p className={styles.loading} role="status"><LoaderCircle className={styles.spinner} size={20} aria-hidden="true" />Loading planner insights…</p> : null}
    {data ? <>
      <div className={styles.scope}>
        <p>Based on {integer.format(data.scope.schedules)} {data.scope.schedulesCapped ? "most recently saved" : "saved"} cloud plans and {integer.format(data.scope.accounts)} {data.scope.accountsCapped ? "most recently registered" : "registered"} accounts. {data.scope.schedulesCapped || data.scope.accountsCapped ? "Rankings describe this sample, not the entire user base. " : ""}Guest and unsynced plans are excluded.</p>
        <p>Updated <time dateTime={data.generatedAt}>{new Date(data.generatedAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" })} ICT</time> · Next refresh eligible after <time dateTime={data.nextRefreshAt}>{new Date(data.nextRefreshAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" })} ICT</time>.</p>
        {data.scope.unreadableSchedules > 0 ? <p>{data.scope.unreadableSchedules} unreadable saved {data.scope.unreadableSchedules === 1 ? "plan is" : "plans are"} excluded from course and term counts.</p> : null}
      </div>
      <div className={styles.metrics}>
        <article><Users size={19} aria-hidden="true" /><small>ACCOUNTS ANALYZED</small><strong>{integer.format(data.scope.accounts)}</strong><p>{integer.format(data.summary.profilesWithFaculty)} with a recognized faculty</p></article>
        <article><CalendarDays size={19} aria-hidden="true" /><small>PLANS WITH COURSES</small><strong>{integer.format(data.summary.nonemptyPlans)}</strong><p>of {integer.format(data.scope.schedules)} cloud plans analyzed</p></article>
        <article><BookOpen size={19} aria-hidden="true" /><small>DISTINCT COURSES</small><strong>{integer.format(data.summary.uniqueCourses)}</strong><p>{integer.format(data.summary.courseSelections)} course and term selections</p></article>
        <article><GraduationCap size={19} aria-hidden="true" /><small>COURSES PER PLAN</small><strong>{data.summary.averageCourses.toLocaleString("en-US", { maximumFractionDigits: 1 })}</strong><p>Average across readable saved plans</p></article>
      </div>
      <div className={styles.charts}>
        <RankingChart title="Most planned courses" description="Students with each course in a saved plan · one count per student, across all years and terms" rows={data.courses} denominator={data.scope.schedules - data.scope.unreadableSchedules} unit="students" limit={10} />
        <RankingChart title="Students by faculty" description="Saved faculty selections · percentage of analyzed accounts, including missing selections" rows={data.faculties} denominator={data.scope.accounts} unit="accounts" tone="green" />
        <SaveActivity rows={data.latestSaves} />
        <RankingChart title="Popular programs" description="Saved major or program selections · percentage of analyzed accounts" rows={data.programs} denominator={data.scope.accounts} unit="accounts" tone="gold" />
        <RankingChart title="Campus distribution" description="Campus selected in account preferences" rows={data.campuses} denominator={data.scope.accounts} unit="accounts" tone="green" />
        <RankingChart title="Planning by year and term" description="Students with courses in each study year and term · a student may appear in multiple terms" rows={data.terms} denominator={data.scope.schedules - data.scope.unreadableSchedules} unit="students" />
        <RankingChart title="Selected study year" description="Study year saved in account preferences" rows={data.studyYears} denominator={data.scope.accounts} unit="accounts" tone="gold" />
        <RankingChart title="Planner language" description="Language saved with cloud plans" rows={data.languages} denominator={data.scope.schedules} unit="plans" tone="green" />
      </div>
      <p className={styles.quotaNote}>Shared for 24 hours. Each snapshot reads up to {data.scope.scheduleLimit} schedule rows and {data.scope.accountLimit} Auth accounts, with no course catalog reads or database writes. Refresh reuses the snapshot until it is eligible for renewal.</p>
    </> : null}
  </section>;
}
