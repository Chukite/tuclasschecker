"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import type { AdminAcademicSelection, AdminDataRecord, AdminDataSection, AdminDataValue, AdminUserAcademicProfile, AdminUserInspection, AdminUserResource, AdminUserResourcePage } from "@/lib/admin-user-types";
import AdminScheduleViewer from "./AdminScheduleViewer";
import styles from "./AdminUserInspector.module.css";

const RESOURCE_LABELS: Record<AdminUserResource, string> = {
  sessions: "Sessions", identities: "Linked identities", memberships: "Team memberships", targets: "Messaging targets",
  mfa: "MFA factors", logs: "Activity logs", passkeys: "Passkeys", sync: "Schedule sync",
};
const FIELD_LABELS: Record<string, string> = {
  $id: "ID", $createdAt: "Created at", $updatedAt: "Updated at", registration: "Registered at", accessedAt: "Last accessed at",
  passwordUpdate: "Password last changed", emailVerification: "Email verified", phoneVerification: "Phone verified",
  campusId: "Campus", facultyId: "Faculty", majorId: "Program / major", pathwayId: "Pathway", focusId: "Focus",
  currentPlanYear: "Current study year", currentPlanTerm: "Current term", courseProgress: "Course progress",
  courseGroupAssignments: "Course group assignments", academicHistory: "Academic history", liquidGlass: "Liquid glass",
  timetableStyle: "Timetable style", realtimeScheduleSync: "Background schedule sync", mfa: "MFA enabled",
  active_plan_year: "Saved active year", active_plan_term: "Saved active term", schedule: "Saved schedule payload",
};

function fieldLabel(key: string) {
  return FIELD_LABELS[key] || key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
}

function DataValue({ value }: { value: AdminDataValue }) {
  if (value === null) return <span className={styles.emptyValue}>Not set</span>;
  if (typeof value === "boolean") return <span>{value ? "Yes" : "No"}</span>;
  if (typeof value !== "object") return <span>{value === "" ? "Empty" : String(value)}</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className={styles.emptyValue}>None saved</span>;
    if (value.every((item) => typeof item !== "object" || item === null)) return <span>{value.map((item) => String(item)).join(", ")}</span>;
    return <div className={styles.nestedList}>{value.map((item, index) => <details key={index}>
      <summary>{recordTitle(item, index)}</summary><div className={styles.detailBody}><DataValue value={item} /></div>
    </details>)}</div>;
  }
  return <DataFields data={value} />;
}

function recordTitle(value: AdminDataValue, index: number) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return [value.code || value.event || value.provider || value.teamName || value.name || value.$id || `Record ${index + 1}`, value.section ? `Section ${value.section}` : ""].filter(Boolean).join(" · ");
  }
  return `Record ${index + 1}`;
}

function DataFields({ data }: { data: AdminDataRecord }) {
  if (!Object.keys(data).length) return <p className={styles.emptyValue}>No saved fields.</p>;
  return <dl className={styles.fields}>{Object.entries(data).map(([key, value]) => <div className={styles.field} key={key}>
    <dt>{fieldLabel(key)}{FIELD_LABELS[key] && <small>{key}</small>}</dt>
    <dd>{value && typeof value === "object" ? <details><summary>{Array.isArray(value) ? `${value.length} items` : `${Object.keys(value).length} fields`}</summary><div className={styles.detailBody}><DataValue value={value} /></div></details> : <DataValue value={value} />}</dd>
  </div>)}</dl>;
}

function SectionData({ section }: { section: AdminDataSection }) {
  return section.status === "ready" && section.data ? <DataFields data={section.data} /> : <p role={section.status === "unavailable" ? "alert" : undefined} className={section.status === "unavailable" ? styles.error : styles.emptyValue}>{section.message}</p>;
}

function AcademicSelection({ selection }: { selection: AdminAcademicSelection }) {
  if (!selection.id) return <span className={styles.emptyValue}>Not provided</span>;
  return <>
    {selection.nameTh || selection.nameEn ? <>
      {selection.nameTh && <span lang="th">{selection.nameTh}</span>}
      {selection.nameEn && selection.nameEn !== selection.nameTh && <span lang="en">{selection.nameEn}</span>}
    </> : <span>Saved selection is not in the current catalog</span>}
    <code>{selection.id}</code>
  </>;
}

function AcademicProfile({ profile }: { profile: AdminUserAcademicProfile }) {
  return <section className={styles.panel} aria-label="Academic profile">
    <h3>Academic profile</h3>
    <dl className={styles.academicProfile}>
      {([['faculty', 'Faculty'], ['major', 'Major / program'], ['campus', 'Campus'], ['pathway', 'Pathway'], ['focus', 'Focus / concentration']] as const).map(([key, label]) => <div key={key}>
        <dt>{label}</dt><dd><AcademicSelection selection={profile[key]} /></dd>
      </div>)}
      <div><dt>Current study year</dt><dd>{profile.studyYear ?? <span className={styles.emptyValue}>Not provided</span>}</dd></div>
      <div><dt>Current term</dt><dd>{profile.term === 3 ? "Summer (3)" : profile.term ?? <span className={styles.emptyValue}>Not provided</span>}</dd></div>
    </dl>
  </section>;
}

function UserResource({ userId, resource }: { userId: string; resource: AdminUserResource }) {
  const [query, setQuery] = useState({ offset: 0, revision: 0 });
  const [page, setPage] = useState<AdminUserResourcePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError("");
      try {
        const params = new URLSearchParams({ resource, offset: String(query.offset) });
        const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}?${params}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load user details. Refresh your admin session and retry.");
        const result = await response.json() as AdminUserResourcePage;
        if (!controller.signal.aborted) setPage(result);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load user details.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [userId, resource, query]);
  return <section className={styles.panel} aria-label={RESOURCE_LABELS[resource]}>
    <div className={styles.sectionHeading}><h3>{RESOURCE_LABELS[resource]}</h3><button type="button" disabled={loading} onClick={() => setQuery((previous) => ({ ...previous, revision: previous.revision + 1 }))}>Refresh {RESOURCE_LABELS[resource].toLowerCase()}</button></div>
    {loading ? <p role="status">Loading details…</p> : error ? <p role="alert" className={styles.error}>{error}</p> : page && <>
      {page.status === "unavailable" ? <p role="alert" className={styles.error}>{page.message}</p> : <>
        <p className={styles.pageStatus} role="status">{page.total} {page.total === 1 ? "record" : "records"}{page.records.length > 0 && ` · Showing ${page.offset + 1}–${page.offset + page.records.length}`}</p>
        {page.records.length === 0 ? <p>No records returned by Appwrite.</p> : page.records.map((item, index) => <details className={styles.resourceRecord} key={typeof item.$id === "string" ? item.$id : index} open={page.records.length === 1}>
          <summary>{recordTitle(item, page.offset + index)}</summary><div className={styles.detailBody}><DataFields data={item} /></div>
        </details>)}
        <div className={styles.pagination}><button type="button" disabled={page.offset === 0} onClick={() => setQuery((previous) => ({ ...previous, offset: Math.max(0, page.offset - 25) }))}>Previous records</button><button type="button" disabled={!page.hasMore} onClick={() => setQuery((previous) => ({ ...previous, offset: page.offset + page.records.length }))}>Next records</button></div>
      </>}
    </>}
  </section>;
}

export default function AdminUserInspector({ inspection, onBack, onRefresh, refreshing }: {
  inspection: AdminUserInspection;
  onBack: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const [section, setSection] = useState<"account" | "preferences" | "plan" | AdminUserResource>("account");
  const { schedule } = inspection;
  return <div className={styles.inspector}>
    <div className={styles.sectionHeading}>
      <button type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />Back to user list</button>
      <button type="button" disabled={refreshing} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" />{refreshing ? "Refreshing…" : "Refresh user"}</button>
    </div>
    <header className={styles.profileHeader}><small>USER DETAILS · READ ONLY</small><h2>{schedule.name || schedule.email || schedule.userId}</h2><p>{schedule.email}</p><code>{schedule.userId}</code></header>
    {inspection.account.status === "ready" && inspection.academicProfile && <AcademicProfile profile={inspection.academicProfile} />}
    <p className={styles.notice}>Snapshot loaded {new Date(inspection.fetchedAt).toLocaleString()}. Only data saved to the server is available; browser-only changes remain on the user’s device. Authentication credentials are redacted.</p>
    <nav className={styles.sections} aria-label="User detail sections">
      <button type="button" aria-pressed={section === "account"} onClick={() => setSection("account")}>Account</button>
      <button type="button" aria-pressed={section === "preferences"} onClick={() => setSection("preferences")}>Academics & preferences</button>
      <button type="button" aria-pressed={section === "plan"} onClick={() => setSection("plan")}>Cloud plan</button>
      {(Object.entries(RESOURCE_LABELS) as [AdminUserResource, string][]).map(([resource, label]) => <button type="button" aria-pressed={section === resource} onClick={() => setSection(resource)} key={resource}>{label}</button>)}
    </nav>
    {section === "account" ? <section className={styles.panel}><h3>Account details</h3><SectionData section={inspection.account} /></section>
      : section === "preferences" ? <section className={styles.panel}><h3>Academics & preferences</h3><p>Academic profile, course progress, academic history, group assignments, and all other saved account preferences.</p>{inspection.account.status === "ready" ? <DataFields data={inspection.preferences} /> : <SectionData section={inspection.account} />}</section>
      : section === "plan" ? <>
        {inspection.scheduleParseError && <p role="alert" className={styles.error}>{inspection.scheduleParseError}</p>}
        <section className={styles.panel}><h3>Complete saved cloud record</h3><p>Includes exemptions, every saved course field, original term assignments, and additional payload fields.</p><SectionData section={inspection.cloudSchedule} /></section>
        {schedule.hasCloudSchedule && !inspection.scheduleParseError && <AdminScheduleViewer key={`${schedule.userId}:${schedule.updatedAt}`} schedule={schedule} onBack={onBack} />}
      </> : <UserResource key={`${schedule.userId}:${section}:${inspection.fetchedAt}`} userId={schedule.userId} resource={section} />}
  </div>;
}
