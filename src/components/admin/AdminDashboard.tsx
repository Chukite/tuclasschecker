"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BellRing,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  Construction,
  Eye,
  EyeOff,
  HeartHandshake,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import AdminUserDirectory from "./AdminUserDirectory";
import AdminUserInspector from "./AdminUserInspector";
import PlannerInsights from "./PlannerInsights";
import type { PlannerAnalytics } from "@/lib/planner-analytics-types";
import type { AdminUserScheduleSummary } from "@/lib/admin-schedule-store";
import type { AdminUserInspection } from "@/lib/admin-user-types";
import { signOut } from "@/lib/appwrite";
import type { AdminDonorShoutout, AdminMaintenanceMode, AdminSiteNotification, NotificationPlacement, NotificationSeverity } from "@/lib/content-types";
import { MotionTabList } from "@/components/Motion";
import styles from "./Admin.module.css";
import AdminAutoAuth from "./AdminAutoAuth";
import useAdminSession from "./useAdminSession";

type Section = "dashboard" | "notifications" | "donors" | "users" | "schedules";
type NotificationFilter = "active" | "scheduled" | "expired" | "draft" | "published";
type NotificationDraft = {
  titleTh: string;
  titleEn: string;
  bodyTh: string;
  bodyEn: string;
  severity: NotificationSeverity;
  placement: NotificationPlacement;
  showInBanner: boolean;
  showInNotificationCenter: boolean;
  isPublished: boolean;
  isDismissible: boolean;
  startsAt: string;
  endsAt: string;
};
type DonorDraft = {
  displayName: string;
  message: string;
  donationLabel: string;
  donationAmount: string;
  donatedAt: string;
  isAnonymous: boolean;
  isPublished: boolean;
  displayOrder: number;
};

const emptyNotification: NotificationDraft = { titleTh: "", titleEn: "", bodyTh: "", bodyEn: "", severity: "info", placement: "banner", showInBanner: true, showInNotificationCenter: true, isPublished: false, isDismissible: true, startsAt: "", endsAt: "" };
const emptyDonor: DonorDraft = { displayName: "", message: "", donationLabel: "", donationAmount: "", donatedAt: "", isAnonymous: false, isPublished: true, displayOrder: 0 };

function localDateTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function isoDateTime(value: string) {
  return value ? new Date(value).toISOString() : undefined;
}

function notificationDraft(record: AdminSiteNotification): NotificationDraft {
  return { ...record, titleEn: record.titleEn || "", bodyEn: record.bodyEn || "", startsAt: localDateTime(record.startsAt), endsAt: localDateTime(record.endsAt) };
}

function donorDraft(record: AdminDonorShoutout): DonorDraft {
  return { ...record, message: record.message || "", donationLabel: record.donationLabel || "", donationAmount: record.donationAmount === undefined ? "" : String(record.donationAmount), donatedAt: record.donatedAt?.slice(0, 10) || "" };
}

function notificationPayload(draft: NotificationDraft) {
  return { ...draft, placement: draft.showInBanner ? "banner" as const : "notification-center" as const, startsAt: isoDateTime(draft.startsAt), endsAt: isoDateTime(draft.endsAt) };
}

function donorPayload(draft: DonorDraft) {
  return { ...draft, donationAmount: draft.donationAmount === "" ? undefined : Number(draft.donationAmount), donatedAt: draft.donatedAt ? new Date(`${draft.donatedAt}T00:00:00`).toISOString() : undefined };
}

function statusOf(record: AdminSiteNotification, now = Date.now()): NotificationFilter {
  if (!record.isPublished) return "draft";
  if (record.startsAt && Date.parse(record.startsAt) > now) return "scheduled";
  if (record.endsAt && Date.parse(record.endsAt) <= now) return "expired";
  return "active";
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((body as { error?: string }).error || "Request failed.");
  return body as T;
}

type AdminDashboardProps = {
  initialDonors?: AdminDonorShoutout[];
  initialError?: string;
  initialMaintenance?: AdminMaintenanceMode;
  initialNotifications?: AdminSiteNotification[];
};

export default function AdminDashboard({
  initialDonors = [],
  initialError = "",
  initialMaintenance = { enabled: false },
  initialNotifications = [],
}: AdminDashboardProps) {
  const [section, setSection] = useState<Section>("dashboard");
  const [notifications, setNotifications] = useState<AdminSiteNotification[]>(initialNotifications);
  const [donors, setDonors] = useState<AdminDonorShoutout[]>(initialDonors);
  const [maintenance, setMaintenance] = useState<AdminMaintenanceMode>(initialMaintenance);
  const [maintenanceMessage, setMaintenanceMessage] = useState(initialMaintenance.message ?? "");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(initialError);
  const [success, setSuccess] = useState("");
  const [notificationFilter, setNotificationFilter] = useState<NotificationFilter>("active");
  const [editingNotification, setEditingNotification] = useState<string | "new" | null>(null);
  const [notificationForm, setNotificationForm] = useState<NotificationDraft>(emptyNotification);
  const [editingDonor, setEditingDonor] = useState<string | "new" | null>(null);
  const [donorForm, setDonorForm] = useState<DonorDraft>(emptyDonor);

  const [schedules, setSchedules] = useState<AdminUserScheduleSummary[]>([]);
  const [schedulesTotal, setSchedulesTotal] = useState(0);
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [scheduleSearchInput, setScheduleSearchInput] = useState("");
  const [scheduleSearchType, setScheduleSearchType] = useState<"auto" | "course" | "user">("auto");
  const [hasSearchedSchedules, setHasSearchedSchedules] = useState(false);
  const [activeViewingSchedule, setActiveViewingSchedule] = useState<AdminUserInspection | null>(null);
  const [loadingScheduleUserId, setLoadingScheduleUserId] = useState<string | null>(null);
  const adminSession = useAdminSession();
  const [insights, setInsights] = useState<PlannerAnalytics | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsError, setInsightsError] = useState("");
  const insightsRequest = useRef<Promise<void> | null>(null);

  const loadInsights = useCallback(() => {
    if (insightsRequest.current) return insightsRequest.current;
    setInsightsLoading(true);
    setInsightsError("");
    const request = api<PlannerAnalytics>("/api/admin/planner-analytics")
      .then(setInsights)
      .catch(() => setInsightsError("Planner insights are temporarily unavailable. Check the Appwrite server read permissions or try again in a few minutes."))
      .finally(() => { setInsightsLoading(false); insightsRequest.current = null; });
    insightsRequest.current = request;
    return request;
  }, []);

  useEffect(() => { void loadInsights(); }, [loadInsights]);

  const loadSchedules = useCallback(async (
    searchQuery = "",
    searchTypeOverride?: "auto" | "course" | "user",
    recent = false,
  ) => {
    const trimmed = searchQuery.trim();
    if (!trimmed && !recent) {
      setSchedules([]);
      setSchedulesTotal(0);
      setHasSearchedSchedules(false);
      return;
    }
    setSchedulesLoading(true);
    setHasSearchedSchedules(true);
    setError("");
    const effectiveType = searchTypeOverride || scheduleSearchType;
    try {
      const params = new URLSearchParams();
      if (trimmed) {
        params.set("search", trimmed);
        params.set("type", effectiveType);
      }
      if (recent) {
        params.set("recent", "true");
        params.set("limit", "50");
      }
      const url = `/api/admin/schedules?${params.toString()}`;
      const result = await api<{ schedules: AdminUserScheduleSummary[]; total: number }>(url);
      setSchedules(result.schedules || []);
      setSchedulesTotal(result.total || 0);
    } catch (scheduleError) {
      setError(scheduleError instanceof Error ? scheduleError.message : "Unable to load user schedules.");
    } finally {
      setSchedulesLoading(false);
    }
  }, [scheduleSearchType]);

  async function inspectUserSchedule(
    userId: string,
    targetYear?: number,
    targetTerm?: 1 | 2 | 3,
  ) {
    setLoadingScheduleUserId(userId);
    setError("");
    try {
      const result = await api<AdminUserInspection>(
        `/api/admin/users/${encodeURIComponent(userId)}`,
      );
      const schedule = result.schedule;
      if (targetYear && targetTerm) {
        schedule.activePlanYear = targetYear;
        schedule.activePlanTerm = targetTerm;
      }
      setActiveViewingSchedule(result);
    } catch (inspectError) {
      setError(inspectError instanceof Error ? inspectError.message : "Unable to load schedule for this user.");
    } finally {
      setLoadingScheduleUserId(null);
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    if (section === "dashboard") void loadInsights();
    try {
      const result = await api<{
        maintenance: AdminMaintenanceMode;
        notifications: AdminSiteNotification[];
        shoutouts: AdminDonorShoutout[];
      }>("/api/admin/content");
      setMaintenance(result.maintenance);
      setMaintenanceMessage(result.maintenance.message ?? "");
      setNotifications(result.notifications);
      setDonors(result.shoutouts);
      if (section === "schedules") {
        void loadSchedules(scheduleSearchInput, undefined, !scheduleSearchInput.trim());
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load content.");
    } finally {
      setLoading(false);
    }
  }, [section, loadSchedules, scheduleSearchInput, loadInsights]);

  const counts = useMemo(() => ({
    active: notifications.filter((item) => statusOf(item) === "active").length,
    scheduled: notifications.filter((item) => statusOf(item) === "scheduled").length,
    expired: notifications.filter((item) => statusOf(item) === "expired").length,
    draft: notifications.filter((item) => statusOf(item) === "draft").length,
    published: notifications.filter((item) => item.isPublished).length,
    donorsPublished: donors.filter((item) => item.isPublished).length,
  }), [donors, notifications]);

  const filteredNotifications = notifications.filter((item) => notificationFilter === "published" ? item.isPublished : statusOf(item) === notificationFilter);

  function announce(message: string) {
    setSuccess(message);
    setError("");
    window.setTimeout(() => setSuccess(""), 3_500);
  }

  async function saveNotification(event: FormEvent) {
    event.preventDefault();
    if (!editingNotification || busy) return;
    if (notificationForm.startsAt && notificationForm.endsAt && Date.parse(notificationForm.endsAt) <= Date.parse(notificationForm.startsAt)) {
      setError("End time must be later than start time.");
      return;
    }
    setBusy("notification-save");
    setError("");
    try {
      const url = editingNotification === "new" ? "/api/admin/notifications" : `/api/admin/notifications/${editingNotification}`;
      const result = await api<{ notification: AdminSiteNotification }>(url, { method: editingNotification === "new" ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(notificationPayload(notificationForm)) });
      setNotifications((current) => editingNotification === "new" ? [result.notification, ...current] : current.map((item) => item.id === result.notification.id ? result.notification : item));
      setEditingNotification(null);
      announce(editingNotification === "new" ? "Notification created." : "Notification updated.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save notification.");
    } finally {
      setBusy("");
    }
  }

  async function toggleNotification(record: AdminSiteNotification) {
    if (busy) return;
    setBusy(`notification-${record.id}`);
    try {
      const result = await api<{ notification: AdminSiteNotification }>(`/api/admin/notifications/${record.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(notificationPayload({ ...notificationDraft(record), isPublished: !record.isPublished })) });
      setNotifications((current) => current.map((item) => item.id === record.id ? result.notification : item));
      announce(result.notification.isPublished ? "Notification published." : "Notification moved to draft.");
    } catch (toggleError) { setError(toggleError instanceof Error ? toggleError.message : "Unable to update notification."); }
    finally { setBusy(""); }
  }

  async function removeNotification(record: AdminSiteNotification) {
    if (busy || !window.confirm(`Permanently delete “${record.titleTh}”? This cannot be undone.`)) return;
    setBusy(`notification-${record.id}`);
    try {
      await api(`/api/admin/notifications/${record.id}`, { method: "DELETE" });
      setNotifications((current) => current.filter((item) => item.id !== record.id));
      announce("Notification deleted.");
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Unable to delete notification."); }
    finally { setBusy(""); }
  }

  async function saveDonor(event: FormEvent) {
    event.preventDefault();
    if (!editingDonor || busy) return;
    setBusy("donor-save");
    setError("");
    try {
      const url = editingDonor === "new" ? "/api/admin/donor-shoutouts" : `/api/admin/donor-shoutouts/${editingDonor}`;
      const result = await api<{ shoutout: AdminDonorShoutout }>(url, { method: editingDonor === "new" ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(donorPayload(donorForm)) });
      setDonors((current) => (editingDonor === "new" ? [...current, result.shoutout] : current.map((item) => item.id === result.shoutout.id ? result.shoutout : item)).sort((a, b) => a.displayOrder - b.displayOrder));
      setEditingDonor(null);
      announce(editingDonor === "new" ? "Supporter shout-out created." : "Supporter shout-out updated.");
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Unable to save supporter."); }
    finally { setBusy(""); }
  }

  async function toggleDonor(record: AdminDonorShoutout) {
    if (busy) return;
    setBusy(`donor-${record.id}`);
    try {
      const result = await api<{ shoutout: AdminDonorShoutout }>(`/api/admin/donor-shoutouts/${record.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(donorPayload({ ...donorDraft(record), isPublished: !record.isPublished })) });
      setDonors((current) => current.map((item) => item.id === record.id ? result.shoutout : item));
      announce(result.shoutout.isPublished ? "Supporter published." : "Supporter moved to draft.");
    } catch (toggleError) { setError(toggleError instanceof Error ? toggleError.message : "Unable to update supporter."); }
    finally { setBusy(""); }
  }

  async function removeDonor(record: AdminDonorShoutout) {
    if (busy || !window.confirm(`Permanently delete the shout-out for “${record.displayName}”? This cannot be undone.`)) return;
    setBusy(`donor-${record.id}`);
    try {
      await api(`/api/admin/donor-shoutouts/${record.id}`, { method: "DELETE" });
      setDonors((current) => current.filter((item) => item.id !== record.id));
      announce("Supporter shout-out deleted.");
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Unable to delete supporter."); }
    finally { setBusy(""); }
  }

  async function moveDonor(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (busy || destination < 0 || destination >= donors.length) return;
    const next = [...donors];
    [next[index], next[destination]] = [next[destination], next[index]];
    setBusy("donor-reorder");
    try {
      const result = await api<{ shoutouts: AdminDonorShoutout[] }>("/api/admin/donor-shoutouts/reorder", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderedIds: next.map((item) => item.id) }) });
      setDonors(result.shoutouts);
      announce("Supporter order updated.");
    } catch (reorderError) { setError(reorderError instanceof Error ? reorderError.message : "Unable to reorder supporters."); }
    finally { setBusy(""); }
  }

  async function saveMaintenance(enabled: boolean) {
    if (busy) return;
    setBusy("maintenance");
    setError("");
    try {
      const result = await api<{ maintenance: AdminMaintenanceMode }>("/api/admin/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, message: maintenanceMessage }),
      });
      setMaintenance(result.maintenance);
      setMaintenanceMessage(result.maintenance.message ?? "");
      announce(enabled !== maintenance.enabled ? (enabled ? "Update mode turned on." : "Update mode turned off. The planner is available again.") : "Update message saved.");
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Unable to save update mode.");
    } finally {
      setBusy("");
    }
  }

  function toggleMaintenance() {
    const enabled = !maintenance.enabled;
    if (enabled && !window.confirm("Turn on update mode? Students will be sent to the under-update page and cannot use the planner until you turn it off.")) return;
    void saveMaintenance(enabled);
  }

  async function logout() {
    if (busy) return;
    setBusy("logout");
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => undefined);
    await signOut().catch(() => undefined);
    window.location.assign("/admin/login");
  }

  if (adminSession.expired) return <AdminAutoAuth destination="/admin" />;

  return (
    <div className={styles.adminShell}>
      <aside className={styles.sidebar}>
        <Link className={styles.sidebarBrand} href="/"><span>TU</span><div><strong>Content desk</strong><small>TU Class Check</small></div></Link>
        <MotionTabList as="nav" aria-label="Admin sections" indicatorClassName={styles.navIndicator} value={section}>
          <button aria-pressed={section === "dashboard"} className={section === "dashboard" ? styles.activeNav : ""} onClick={() => { setSection("dashboard"); setActiveViewingSchedule(null); }} type="button"><LayoutDashboard size={17} />Dashboard</button>
          <button aria-pressed={section === "notifications"} className={section === "notifications" ? styles.activeNav : ""} onClick={() => { setSection("notifications"); setActiveViewingSchedule(null); }} type="button"><BellRing size={17} />Notifications <b>{notifications.length}</b></button>
          <button aria-pressed={section === "donors"} className={section === "donors" ? styles.activeNav : ""} onClick={() => { setSection("donors"); setActiveViewingSchedule(null); }} type="button"><HeartHandshake size={17} />Supporters <b>{donors.length}</b></button>
          <button aria-pressed={section === "users"} className={section === "users" ? styles.activeNav : ""} onClick={() => { setSection("users"); setActiveViewingSchedule(null); }} type="button"><Users size={17} />Users</button>
          <button aria-pressed={section === "schedules"} className={section === "schedules" ? styles.activeNav : ""} onClick={() => { setSection("schedules"); setActiveViewingSchedule(null); void loadSchedules(scheduleSearchInput, undefined, !scheduleSearchInput.trim()); }} type="button"><CalendarDays size={17} />User schedules</button>
          <Link className={styles.statisticsLink} href="/stastic"><BarChart3 size={17} />Website statistics</Link>
        </MotionTabList>
        <button className={styles.logoutButton} disabled={Boolean(busy)} onClick={logout} type="button"><LogOut size={16} />Sign out</button>
      </aside>

      <main className={styles.adminMain}>
        <header className={styles.adminHeader}>
          <div>
            <small>SERVER-AUTHORIZED WORKSPACE</small>
            <h1>{section === "dashboard" ? "Dashboard" : section === "notifications" ? "Notifications" : section === "donors" ? "Donor shout-outs" : section === "users" ? "Users" : "User schedules"}</h1>
          </div>
          <button disabled={loading || schedulesLoading || Boolean(busy)} onClick={() => void load()} type="button"><RefreshCw className={loading || schedulesLoading ? styles.spinner : ""} size={16} />Refresh</button>
        </header>
        <div aria-live="polite" className={styles.liveRegion}>{error && <span className={styles.errorBanner}><AlertTriangle size={16} />{error}</span>}{success && <span className={styles.successBanner}><Check size={16} />{success}</span>}</div>

        {loading ? <div className={styles.loadingState}><LoaderCircle className={styles.spinner} size={28} /><span>Loading protected content…</span></div> : section === "dashboard" ? (
          <div className={styles.dashboardGrid}>
            <PlannerInsights data={insights} loading={insightsLoading} error={insightsError} onReload={() => void loadInsights()} />
            <section className={`${styles.maintenancePanel} ${maintenance.enabled ? styles.maintenancePanelActive : ""}`}>
              <div className={styles.maintenanceIcon}><Construction size={21} /></div>
              <div className={styles.maintenanceCopy}>
                <small>PUBLIC SERVICE ACCESS</small>
                <h2>{maintenance.enabled ? "Update mode is on" : "Planner is available"}</h2>
                <p>{maintenance.enabled ? "Student-facing planner and shared-plan import pages now show the under-update screen." : "Turn this on before maintenance to pause student access to the planner."}</p>
                {maintenance.updatedAt && <time dateTime={maintenance.updatedAt}>Last changed {new Date(maintenance.updatedAt).toLocaleString()}</time>}
              </div>
              <div className={styles.maintenanceActions}>
                {maintenance.enabled && <Link href="/under-update" target="_blank"><Eye size={15} />Preview public page</Link>}
                <button aria-pressed={maintenance.enabled} className={maintenance.enabled ? styles.maintenanceOffButton : styles.maintenanceOnButton} disabled={Boolean(busy)} onClick={toggleMaintenance} type="button">
                  {busy === "maintenance" ? <LoaderCircle className={styles.spinner} size={16} /> : <Power size={16} />}
                  {maintenance.enabled ? "Turn off update mode" : "Turn on update mode"}
                </button>
              </div>
              <div className={styles.maintenanceMessageEditor}>
                <label htmlFor="maintenance-message">Message on maintenance page</label>
                <textarea id="maintenance-message" maxLength={500} onChange={(event) => setMaintenanceMessage(event.target.value)} placeholder="Leave blank to use the standard message" rows={2} value={maintenanceMessage} />
                <button disabled={Boolean(busy) || maintenanceMessage === (maintenance.message ?? "")} onClick={() => void saveMaintenance(maintenance.enabled)} type="button">
                  {busy === "maintenance" ? <LoaderCircle className={styles.spinner} size={16} /> : <Save size={16} />}Save message
                </button>
                <small>Shown when update mode is on · {maintenanceMessage.length}/500</small>
              </div>
            </section>
            <section className={styles.summaryPanel}><span><BellRing size={18} /></span><small>ACTIVE NOW</small><strong>{counts.active}</strong><p>Notifications currently visible to users</p><button onClick={() => { setSection("notifications"); setNotificationFilter("active"); }} type="button">Review active notices</button></section>
            <section className={styles.summaryPanel}><span><HeartHandshake size={18} /></span><small>PUBLISHED SUPPORTERS</small><strong>{counts.donorsPublished}</strong><p>Public acknowledgements on the credit page</p><button onClick={() => setSection("donors")} type="button">Manage supporters</button></section>
            <section className={styles.summaryPanel}><span><CalendarDays size={18} /></span><small>USER SCHEDULES</small><strong style={{ fontSize: "28px", marginTop: "10px", marginBottom: "10px" }}>Recent plans</strong><p>Browse saved student plans or search by user and course</p><button onClick={() => { setSection("schedules"); setScheduleSearchInput(""); setActiveViewingSchedule(null); void loadSchedules("", undefined, true); }} type="button">View recent schedules</button></section>
            <section className={styles.statusPanel}><h2>Publishing queue</h2><div><span>Scheduled notifications</span><b>{counts.scheduled}</b></div><div><span>Notification drafts</span><b>{counts.draft}</b></div><div><span>Expired notifications</span><b>{counts.expired}</b></div><div><span>Supporter drafts</span><b>{donors.length - counts.donorsPublished}</b></div></section>
            <section className={styles.securityPanel}><h2>Security boundary</h2><p>Every read and mutation on this desk repeats server-side Appwrite account verification. Content tables are accessed only with the server API key.</p><ul><li>Verified-email allowlist</li><li>Optional stable user-ID match</li><li>HttpOnly short-lived admin cookie</li><li>No browser database write permissions</li><li>Read-only user schedule inspection</li></ul></section>
          </div>
        ) : section === "notifications" ? (
          <div className={styles.contentArea} key={section}>
            <div className={styles.toolbar}><div className={styles.filterTabs}>{(["active", "scheduled", "expired", "draft", "published"] as NotificationFilter[]).map((filter) => <button className={notificationFilter === filter ? styles.activeFilter : ""} key={filter} onClick={() => setNotificationFilter(filter)} type="button">{filter}<b>{counts[filter]}</b></button>)}</div><button className={styles.primaryButton} disabled={Boolean(busy)} onClick={() => { setNotificationForm(emptyNotification); setEditingNotification("new"); }} type="button"><Plus size={16} />New notification</button></div>
            {editingNotification && <form className={styles.editor} onSubmit={saveNotification}>
              <div className={styles.editorHeading}><div><small>{editingNotification === "new" ? "CREATE" : "EDIT"}</small><h2>{editingNotification === "new" ? "New notification" : "Edit notification"}</h2></div><button aria-label="Close editor" disabled={Boolean(busy)} onClick={() => setEditingNotification(null)} type="button"><X size={18} /></button></div>
              <div className={styles.formGrid}><label>หัวข้อภาษาไทย<input maxLength={160} onChange={(event) => setNotificationForm({ ...notificationForm, titleTh: event.target.value })} required value={notificationForm.titleTh} /></label><label>English title <small>optional</small><input maxLength={160} onChange={(event) => setNotificationForm({ ...notificationForm, titleEn: event.target.value })} value={notificationForm.titleEn} /></label><label className={styles.fullField}>เนื้อหาภาษาไทย<textarea maxLength={4000} onChange={(event) => setNotificationForm({ ...notificationForm, bodyTh: event.target.value })} required rows={4} value={notificationForm.bodyTh} /></label><label className={styles.fullField}>English body <small>optional</small><textarea maxLength={4000} onChange={(event) => setNotificationForm({ ...notificationForm, bodyEn: event.target.value })} rows={4} value={notificationForm.bodyEn} /></label><label>Severity<select onChange={(event) => setNotificationForm({ ...notificationForm, severity: event.target.value as NotificationSeverity })} value={notificationForm.severity}><option value="info">Info</option><option value="success">Success</option><option value="warning">Warning</option><option value="critical">Critical</option></select></label><label>Starts at <small>optional</small><input onChange={(event) => setNotificationForm({ ...notificationForm, startsAt: event.target.value })} type="datetime-local" value={notificationForm.startsAt} /></label><label>Ends at <small>optional</small><input min={notificationForm.startsAt || undefined} onChange={(event) => setNotificationForm({ ...notificationForm, endsAt: event.target.value })} type="datetime-local" value={notificationForm.endsAt} /></label></div>
              <div className={styles.checkRow}><label><input checked={notificationForm.showInBanner} onChange={(event) => setNotificationForm({ ...notificationForm, showInBanner: event.target.checked })} type="checkbox" />Show as page banner</label><label><input checked={notificationForm.showInNotificationCenter} onChange={(event) => setNotificationForm({ ...notificationForm, showInNotificationCenter: event.target.checked })} type="checkbox" />Show in notification center</label><label><input checked={notificationForm.isDismissible} onChange={(event) => setNotificationForm({ ...notificationForm, isDismissible: event.target.checked })} type="checkbox" />Dismissible</label><label><input checked={notificationForm.isPublished} onChange={(event) => setNotificationForm({ ...notificationForm, isPublished: event.target.checked })} type="checkbox" />Publish when saved</label></div>
              <div className={`${styles.notificationPreview} ${styles[`severity_${notificationForm.severity}`]}`}><small><Eye size={13} />PUBLIC PREVIEW · {[notificationForm.showInBanner && "banner", notificationForm.showInNotificationCenter && "notification center"].filter(Boolean).join(" + ") || "select a placement"}</small><strong>{notificationForm.titleTh || "หัวข้อประกาศ"}</strong><p>{notificationForm.bodyTh || "เนื้อหาประกาศจะแสดงเป็นข้อความธรรมดา"}</p></div>
              <div className={styles.editorActions}><button disabled={Boolean(busy)} onClick={() => setEditingNotification(null)} type="button">Cancel</button><button className={styles.primaryButton} disabled={Boolean(busy)} type="submit">{busy === "notification-save" ? <LoaderCircle className={styles.spinner} size={16} /> : <Save size={16} />}Save notification</button></div>
            </form>}
            <div className={styles.recordList}>{filteredNotifications.length ? filteredNotifications.map((record) => <article className={styles.recordCard} key={record.id}><div className={`${styles.severityBar} ${styles[`severity_${record.severity}`]}`} /><div className={styles.recordBody}><div className={styles.recordMeta}><span className={styles.statusTag}>{statusOf(record)}</span><span>{record.severity}</span>{record.showInBanner && <span>banner</span>}{record.showInNotificationCenter && <span>notification center</span>}</div><h3>{record.titleTh}</h3><p>{record.bodyTh}</p><small>Updated {new Date(record.updatedAt).toLocaleString()}</small></div><div className={styles.recordActions}><button disabled={Boolean(busy)} onClick={() => { setNotificationForm(notificationDraft(record)); setEditingNotification(record.id); }} title="Edit" type="button"><Pencil size={16} /></button><button disabled={Boolean(busy)} onClick={() => void toggleNotification(record)} title={record.isPublished ? "Unpublish" : "Publish"} type="button">{record.isPublished ? <EyeOff size={16} /> : <Eye size={16} />}</button><button className={styles.dangerButton} disabled={Boolean(busy)} onClick={() => void removeNotification(record)} title="Delete permanently" type="button"><Trash2 size={16} /></button></div></article>) : <div className={styles.emptyState}>No {notificationFilter} notifications.</div>}</div>
          </div>
        ) : section === "donors" ? (
          <div className={styles.contentArea} key={section}>
            <div className={styles.toolbar}><p>Drag-free order controls remain keyboard accessible. The top item appears first.</p><button className={styles.primaryButton} disabled={Boolean(busy)} onClick={() => { setDonorForm({ ...emptyDonor, displayOrder: donors.length }); setEditingDonor("new"); }} type="button"><Plus size={16} />New supporter</button></div>
            {editingDonor && <form className={styles.editor} onSubmit={saveDonor}>
              <div className={styles.editorHeading}><div><small>{editingDonor === "new" ? "CREATE" : "EDIT"}</small><h2>{editingDonor === "new" ? "New donor shout-out" : "Edit donor shout-out"}</h2></div><button aria-label="Close editor" disabled={Boolean(busy)} onClick={() => setEditingDonor(null)} type="button"><X size={18} /></button></div>
              <div className={styles.formGrid}><label>Public display name<input maxLength={100} onChange={(event) => setDonorForm({ ...donorForm, displayName: event.target.value })} required value={donorForm.displayName} /></label><label>Donation date <small>optional</small><input onChange={(event) => setDonorForm({ ...donorForm, donatedAt: event.target.value })} type="date" value={donorForm.donatedAt} /></label><label>Donation amount (THB) <small>optional</small><input inputMode="decimal" min="0" max="10000000" onChange={(event) => setDonorForm({ ...donorForm, donationAmount: event.target.value })} placeholder="100" step="0.01" type="number" value={donorForm.donationAmount} /></label><label>Public label <small>optional</small><input maxLength={100} onChange={(event) => setDonorForm({ ...donorForm, donationLabel: event.target.value })} placeholder="Coffee supporter" value={donorForm.donationLabel} /></label><label>Display order<input max={10000} min={-10000} onChange={(event) => setDonorForm({ ...donorForm, displayOrder: Number(event.target.value) })} required type="number" value={donorForm.displayOrder} /></label><label className={styles.fullField}>Public message <small>optional</small><textarea maxLength={1000} onChange={(event) => setDonorForm({ ...donorForm, message: event.target.value })} rows={3} value={donorForm.message} /></label></div>
              <div className={styles.checkRow}><label><input checked={donorForm.isAnonymous} onChange={(event) => setDonorForm({ ...donorForm, isAnonymous: event.target.checked })} type="checkbox" />Anonymous — public name and message are suppressed</label><label><input checked={donorForm.isPublished} onChange={(event) => setDonorForm({ ...donorForm, isPublished: event.target.checked })} type="checkbox" />Publish when saved</label></div>
              <div className={styles.donorPreview}><small><HeartHandshake size={13} />PUBLIC PREVIEW</small><strong>{donorForm.isAnonymous ? "Anonymous Supporter" : donorForm.displayName || "Supporter name"}</strong>{donorForm.donationAmount && <span>฿{Number(donorForm.donationAmount).toLocaleString("th-TH", { maximumFractionDigits: 2 })}</span>}{donorForm.donationLabel && <span>{donorForm.donationLabel}</span>}{donorForm.message && !donorForm.isAnonymous && <p>“{donorForm.message}”</p>}</div>
              <div className={styles.editorActions}><button disabled={Boolean(busy)} onClick={() => setEditingDonor(null)} type="button">Cancel</button><button className={styles.primaryButton} disabled={Boolean(busy)} type="submit">{busy === "donor-save" ? <LoaderCircle className={styles.spinner} size={16} /> : <Save size={16} />}Save supporter</button></div>
            </form>}
            <div className={styles.recordList}>{donors.length ? donors.map((record, index) => <article className={styles.recordCard} key={record.id}><div className={styles.orderControls}><button aria-label={`Move ${record.displayName} up`} disabled={Boolean(busy) || index === 0} onClick={() => void moveDonor(index, -1)} type="button"><ArrowUp size={15} /></button><b>{index + 1}</b><button aria-label={`Move ${record.displayName} down`} disabled={Boolean(busy) || index === donors.length - 1} onClick={() => void moveDonor(index, 1)} type="button"><ArrowDown size={15} /></button></div><div className={styles.recordBody}><div className={styles.recordMeta}><span className={styles.statusTag}>{record.isPublished ? "published" : "draft"}</span>{record.isAnonymous && <span>anonymous</span>}{record.donationAmount !== undefined && <span>฿{record.donationAmount.toLocaleString("th-TH", { maximumFractionDigits: 2 })}</span>}{record.donationLabel && <span>{record.donationLabel}</span>}</div><h3>{record.isAnonymous ? "Anonymous Supporter" : record.displayName}</h3>{record.message && !record.isAnonymous && <p>{record.message}</p>}<small>{record.donatedAt ? `Donated ${new Date(record.donatedAt).toLocaleDateString()} · ` : ""}Updated {new Date(record.updatedAt).toLocaleString()}</small></div><div className={styles.recordActions}><button disabled={Boolean(busy)} onClick={() => { setDonorForm(donorDraft(record)); setEditingDonor(record.id); }} title="Edit" type="button"><Pencil size={16} /></button><button disabled={Boolean(busy)} onClick={() => void toggleDonor(record)} title={record.isPublished ? "Unpublish" : "Publish"} type="button">{record.isPublished ? <EyeOff size={16} /> : <Eye size={16} />}</button><button className={styles.dangerButton} disabled={Boolean(busy)} onClick={() => void removeDonor(record)} title="Delete permanently" type="button"><Trash2 size={16} /></button></div></article>) : <div className={styles.emptyState}>No supporter shout-outs yet.</div>}</div>
          </div>
        ) : section === "users" ? (
          activeViewingSchedule ? <AdminUserInspector
            key={activeViewingSchedule.schedule.userId}
            inspection={activeViewingSchedule}
            onBack={() => setActiveViewingSchedule(null)}
            onRefresh={() => void inspectUserSchedule(activeViewingSchedule.schedule.userId)}
            refreshing={loadingScheduleUserId !== null}
          /> : <AdminUserDirectory onInspect={(userId) => void inspectUserSchedule(userId)} inspectingUserId={loadingScheduleUserId} />
        ) : (
          /* section === "schedules" */
          activeViewingSchedule ? (
            <AdminUserInspector
              key={activeViewingSchedule.schedule.userId}
              onBack={() => setActiveViewingSchedule(null)}
              inspection={activeViewingSchedule}
              onRefresh={() => void inspectUserSchedule(activeViewingSchedule.schedule.userId)}
              refreshing={loadingScheduleUserId !== null}
            />
          ) : (
            <div className={styles.contentArea} key={section}>
              <div className={styles.searchTypePills}>
                <button
                  type="button"
                  className={scheduleSearchType === "auto" ? styles.activePill : ""}
                  onClick={() => setScheduleSearchType("auto")}
                >
                  Smart / All
                </button>
                <button
                  type="button"
                  className={scheduleSearchType === "course" ? styles.activePill : ""}
                  onClick={() => setScheduleSearchType("course")}
                >
                  <BookOpen size={12} style={{ display: "inline", marginRight: 4, verticalAlign: "-1px" }} />
                  Course Code (e.g. SA110)
                </button>
                <button
                  type="button"
                  className={scheduleSearchType === "user" ? styles.activePill : ""}
                  onClick={() => setScheduleSearchType("user")}
                >
                  Student ID / Email
                </button>
              </div>

              <div className={styles.toolbar}>
                <form
                  className={styles.scheduleSearchWrap}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadSchedules(scheduleSearchInput);
                  }}
                >
                  <input
                    onChange={(e) => setScheduleSearchInput(e.target.value)}
                    placeholder={
                      scheduleSearchType === "course"
                        ? "Enter course code (e.g. SA110, TU100, CS101)..."
                        : scheduleSearchType === "user"
                        ? "Enter student User ID or registered email..."
                        : "Search by course code (e.g. SA110), student ID, or email..."
                    }
                    value={scheduleSearchInput}
                  />
                  <button
                    className={styles.primaryButton}
                    disabled={schedulesLoading || !scheduleSearchInput.trim()}
                    type="submit"
                  >
                    <Search size={15} />
                    Search
                  </button>
                  {scheduleSearchInput && (
                    <button
                      disabled={schedulesLoading}
                      onClick={() => {
                        setScheduleSearchInput("");
                        void loadSchedules("", undefined, true);
                      }}
                      type="button"
                    >
                      Clear
                    </button>
                  )}
                </form>
                {hasSearchedSchedules && (
                  <button
                    disabled={schedulesLoading}
                    onClick={() => void loadSchedules(scheduleSearchInput, undefined, !scheduleSearchInput.trim())}
                    type="button"
                  >
                    <RefreshCw className={schedulesLoading ? styles.spinner : ""} size={16} />
                    {scheduleSearchInput.trim() ? "Refresh" : "Refresh recent"}
                  </button>
                )}
              </div>

              {schedulesLoading ? (
                <div className={styles.loadingState}>
                  <LoaderCircle className={styles.spinner} size={28} />
                  <span>Searching student schedules…</span>
                </div>
              ) : !hasSearchedSchedules ? (
                <div className={styles.schedulePortalCard}>
                  <div className={styles.schedulePortalIcon}>
                    <Search size={26} />
                  </div>
                  <span className={styles.schedulePortalHint}>Database Read Optimization</span>
                  <h3>On-Demand User Schedule Search</h3>
                  <p>
                    Search for any student&apos;s schedule by Appwrite User ID, registered email, or course code
                    (e.g. <strong>SA110</strong>, <strong>TU100</strong>) to see all students who registered that course.
                  </p>
                  <form
                    className={styles.schedulePortalSearch}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void loadSchedules(scheduleSearchInput);
                    }}
                  >
                    <input
                      autoFocus
                      onChange={(e) => setScheduleSearchInput(e.target.value)}
                      placeholder="Course code (e.g. SA110) or student ID/email..."
                      value={scheduleSearchInput}
                    />
                    <button disabled={schedulesLoading || !scheduleSearchInput.trim()} type="submit">
                      <Search size={15} />
                      Search
                    </button>
                  </form>
                  <div className={styles.portalQuickExamples}>
                    <span>Quick course search:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleSearchInput("SA110");
                        setScheduleSearchType("course");
                        void loadSchedules("SA110", "course");
                      }}
                    >
                      SA110
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleSearchInput("TU100");
                        setScheduleSearchType("course");
                        void loadSchedules("TU100", "course");
                      }}
                    >
                      TU100
                    </button>
                  </div>
                </div>
              ) : schedules.length ? (
                <>
                  <div className={styles.searchResultSummary}>
                    {!scheduleSearchInput.trim() ? (
                      <>
                        <CalendarDays size={16} />
                        <span>
                          Showing <strong>{schedules.length}</strong> recent saved {schedules.length === 1 ? "schedule" : "schedules"}
                          {schedulesTotal > schedules.length ? ` of ${schedulesTotal}` : ""}
                        </span>
                      </>
                    ) : schedules.some((s) => s.matchedCourses && s.matchedCourses.length > 0) ? (
                      <>
                        <BookOpen size={16} />
                        <span>
                          Found <strong>{schedules.length}</strong> {schedules.length === 1 ? "student" : "students"} who registered for{" "}
                          <mark>{scheduleSearchInput.trim().toUpperCase()}</mark>
                        </span>
                      </>
                    ) : (
                      <span>
                        Found <strong>{schedules.length}</strong> {schedules.length === 1 ? "student record" : "student records"} matching &ldquo;{scheduleSearchInput}&rdquo;
                      </span>
                    )}
                  </div>
                  <div className={styles.recordList}>
                    {schedules.map((record) => (
                      <article className={styles.recordCard} key={record.userId}>
                        <div className={styles.severityBar} style={{ background: "var(--tu-red)" }} />
                        <div className={styles.recordBody}>
                          <div className={styles.recordMeta}>
                            {record.hasCloudSchedule !== false ? (
                              <>
                                <span className={styles.statusTag}>
                                  Year {record.activePlanYear} · Term {record.activePlanTerm === 3 ? "Summer" : record.activePlanTerm}
                                </span>
                                <span>{record.courseCount} courses</span>
                                <span>Lang: {record.language.toUpperCase()}</span>
                              </>
                            ) : (
                              <span className={styles.statusTag} style={{ background: "#fff2df", color: "#b36b00" }}>
                                No Cloud Schedule
                              </span>
                            )}
                            <span className={styles.scheduleUserBadge}>ID: {record.userId}</span>
                          </div>

                          <h3>{record.name || "Registered Student"}</h3>
                          {record.email ? (
                            <p className={styles.scheduleUserEmail}>
                              <Mail size={14} />
                              <span>{record.email}</span>
                            </p>
                          ) : (
                            <p className={styles.scheduleUserEmail} style={{ opacity: 0.6 }}>
                              <span>No email recorded in Appwrite Auth</span>
                            </p>
                          )}

                          {record.matchedCourses && record.matchedCourses.length > 0 && (
                            <div className={styles.matchedCourseSection}>
                              {record.matchedCourses.map((mc, idx) => (
                                <div className={styles.matchedCourseBadge} key={idx}>
                                  <BookOpen size={13} />
                                  <span className={styles.matchedCourseCode}>{mc.code}</span>
                                  {mc.section && <span className={styles.matchedCourseSec}>Sec {mc.section}</span>}
                                  {(mc.nameTh || mc.nameEn) && (
                                    <span className={styles.matchedCourseName}>· {mc.nameTh || mc.nameEn}</span>
                                  )}
                                  <span className={styles.matchedCourseTerm}>
                                    Year {mc.planYear} · Term {mc.planTerm === 3 ? "Summer" : mc.planTerm}
                                  </span>
                                  {mc.studyTime && <span className={styles.matchedCourseTime}>{mc.studyTime}</span>}
                                </div>
                              ))}
                            </div>
                          )}

                          {record.hasCloudSchedule === false ? (
                            <div className={styles.noScheduleNotice}>
                              <AlertCircle size={15} />
                              <span>
                                This student is registered in Appwrite Auth, but has not saved any schedule to the cloud database yet.
                              </span>
                            </div>
                          ) : (
                            <small>Last active {record.updatedAt ? new Date(record.updatedAt).toLocaleString() : "Never"}</small>
                          )}
                        </div>
                        <div className={styles.recordActions}>
                            <button
                              className={styles.viewScheduleBtn}
                              disabled={loadingScheduleUserId === record.userId}
                              onClick={() => {
                                const targetYear = record.matchedCourses?.[0]?.planYear;
                                const targetTerm = (record.matchedCourses?.[0]?.planTerm as (1 | 2 | 3) | undefined);
                                void inspectUserSchedule(record.userId, targetYear, targetTerm);
                              }}
                              title="View all user details (Read-only)"
                              type="button"
                            >
                              {loadingScheduleUserId === record.userId ? (
                                <LoaderCircle className={styles.spinner} size={15} />
                              ) : (
                                <Eye size={15} />
                              )}
                              Inspect user
                            </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              ) : (
                <div className={styles.emptyState}>
                  {scheduleSearchInput.trim()
                    ? <>No user or schedule found matching &ldquo;{scheduleSearchInput}&rdquo;.{scheduleSearchType === "course" && " Make sure the course code is correct (e.g. SA110)."}</>
                    : "No saved user schedules yet."}
                </div>
              )}
            </div>
          )
        )}
      </main>
    </div>
  );
}
