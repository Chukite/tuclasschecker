"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, Check, GraduationCap, Languages, LoaderCircle, LockKeyhole, Printer, TriangleAlert } from "lucide-react";
import GraduationProgress, { preloadGraduationProgress } from "@/components/GraduationProgressLoader";
import ThemeToggle from "@/components/ThemeToggle";
import {
  getCurrentUser,
  loadCloudSchedule,
  readAcademicProfile,
  type AuthUser,
} from "@/lib/appwrite";
import { parseCampusId, RANGSIT_CAMPUS_ID } from "@/lib/campus";
import { readLocalSchedule, restoreCourses } from "@/lib/schedule-storage";
import type { ExemptedCourse, Language, PlannedCourse } from "@/lib/types";
import navbarStyles from "@/components/SiteNavbar.module.css";
import SiteNavbar from "@/components/SiteNavbar";
import styles from "./StudyReportPage.module.css";

const FeedbackModal = dynamic(() => import("@/components/FeedbackModal"), { ssr: false });
const REPORT_ACCURACY_STORAGE_PREFIX = "tu-class-check:study-report-accuracy-ack:v1";

const copy = {
  th: {
    back: "กลับไปจัดตารางเรียน",
    title: "เช็กแผนเรียนของฉัน",
    subtitle: "อัปเดตวิชาที่เรียนแล้ว เช็กหน่วยกิตตามหมวด และดูว่าต้องเรียนอะไรเพิ่ม",
    overview: "ภาพรวมหน่วยกิต",
    gaps: "แผนยังขาดอะไร",
    courses: "รายวิชาของฉัน",
    navigation: "ส่วนต่าง ๆ ของรายงาน",
    accuracyTitle: "ข้อมูลในรายงานอาจคลาดเคลื่อน",
    accuracyDescription: "รายงานนี้เป็นเครื่องมือช่วยวางแผน ข้อมูลหลักสูตรและข้อกำหนดอาจไม่ครบถ้วน ไม่ถูกต้อง หรือไม่เป็นปัจจุบัน และไม่ใช่ข้อมูลทางการ โปรดใช้วิจารณญาณของตนเองและตรวจสอบข้อมูลจากมหาวิทยาลัยก่อนตัดสินใจทุกครั้ง",
    accuracyAgreement: "ฉันเข้าใจว่ารายงานนี้อาจมีข้อมูลไม่ถูกต้อง และจะตรวจสอบกับข้อมูลทางการของมหาวิทยาลัยก่อนตัดสินใจ",
    acceptAccuracy: "รับทราบและเปิดรายงาน",
    reportAccuracy: "พบข้อมูลผิดพลาด? แจ้งให้เราทราบ",
    signInTitle: "เข้าสู่ระบบเพื่อดูรายงานการเรียน",
    signInHint: "รายงานนี้ใช้ข้อมูลบัญชีและแผนการเรียนส่วนตัว จึงเปิดได้เฉพาะผู้ใช้ที่เข้าสู่ระบบแล้ว",
    openAccount: "เปิดเมนูบัญชี",
    loading: "กำลังโหลดรายงาน",
    errorTitle: "โหลดรายงานไม่สำเร็จ",
    errorHint: "กรุณากลับไปที่ตัวจัดตารางและลองใหม่อีกครั้ง",
    unsupportedCampusTitle: "รายงานการเรียนยังไม่รองรับศูนย์นี้",
    unsupportedCampusHint: "รายงานนี้รองรับเฉพาะศูนย์รังสิต โปรดเลือกศูนย์รังสิตในเมนูบัญชี แล้วเปิดรายงานอีกครั้ง",
    retry: "กลับไปจัดตารางเรียน",
    language: "English",
    print: "พิมพ์รายงานสำหรับอาจารย์ที่ปรึกษา",
  },
  en: {
    back: "Back to planner",
    title: "My degree checklist",
    subtitle: "Update your courses, check credits by group, and see what to take next.",
    overview: "Credit overview",
    gaps: "Plan gaps",
    courses: "My courses",
    navigation: "Report sections",
    accuracyTitle: "Study report information may be inaccurate",
    accuracyDescription: "This report is a planning aid, not an official university record. Course and graduation requirement information may be incomplete, inaccurate, or out of date. Use it at your own discretion and always verify official university information before making decisions.",
    accuracyAgreement: "I understand this report may contain inaccurate information and will check official university sources before making decisions.",
    acceptAccuracy: "I understand and continue",
    reportAccuracy: "Found incorrect information? Report it",
    signInTitle: "Log in to view your study report",
    signInHint: "This report uses your account and private study plan, so it is available only to signed-in users.",
    openAccount: "Open account menu",
    loading: "Loading report",
    errorTitle: "The report could not be loaded",
    errorHint: "Return to the planner and try again.",
    unsupportedCampusTitle: "Study report isn’t supported for this campus",
    unsupportedCampusHint: "The report currently supports Rangsit Campus only. Choose Rangsit Campus in the account menu, then reopen the report.",
    retry: "Back to planner",
    language: "ไทย",
    print: "Print advisor report",
  },
};

type LoadState = "loading" | "ready" | "signed-out" | "unsupported-campus" | "error";

export default function StudyReportPage() {
  const [language, setLanguage] = useState<Language>("th");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [courses, setCourses] = useState<PlannedCourse[]>([]);
  const [exemptedCourses, setExemptedCourses] = useState<ExemptedCourse[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [hasAcceptedAccuracyNotice, setHasAcceptedAccuracyNotice] = useState(false);
  const [hasConfirmedAccuracyNotice, setHasConfirmedAccuracyNotice] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const reportOwner = useRef<string | null>(null);
  const labels = copy[language];

  useEffect(() => {
    if (loadState !== "ready" || !user) {
      setHasAcceptedAccuracyNotice(false);
      setHasConfirmedAccuracyNotice(false);
      return;
    }

    let acknowledged = false;
    try {
      acknowledged = window.localStorage.getItem(`${REPORT_ACCURACY_STORAGE_PREFIX}:${user.$id}`) === "true";
    } catch {
      // Keep the notice visible if browser storage is unavailable.
    }
    setHasAcceptedAccuracyNotice(acknowledged);
  }, [loadState, user]);

  useEffect(() => {
    let active = true;

    async function loadReport() {
      try {
        const currentUser = await getCurrentUser();
        if (!active) return;
        if (!currentUser) {
          setLoadState("signed-out");
          return;
        }

        reportOwner.current = currentUser.$id;
        setUser(currentUser);
        if (parseCampusId(currentUser.prefs?.campusId) !== RANGSIT_CAMPUS_ID) {
          setLoadState("unsupported-campus");
          return;
        }

        const local = readLocalSchedule(currentUser.$id);
        reportOwner.current = currentUser.$id;
        setCourses(local.courses);
        setExemptedCourses(local.exemptedCourses ?? []);
        setLanguage(local.language);
        const hasLocalPlan = local.updatedAt > 0 || local.courses.length > 0 || Boolean(local.exemptedCourses?.length);
        if (hasLocalPlan) setLoadState("ready");
        // Public curriculum resources can load while private cloud sync runs.
        // The loader retries failures when it becomes visible.
        void preloadGraduationProgress(readAcademicProfile(currentUser).majorId).catch(() => undefined);

        try {
          const cloud = await loadCloudSchedule(currentUser.$id);
          if (!active || reportOwner.current !== currentUser.$id) return;
          if (cloud && cloud.updatedAt >= local.updatedAt) {
            setCourses(restoreCourses(JSON.stringify(cloud.courses)));
            setExemptedCourses(cloud.exemptedCourses ?? []);
            setLanguage(cloud.language);
          }
        } catch {
          // The account is still valid; a private local copy can render the
          // report while the cloud schedule is temporarily unavailable.
        }

        if (active && reportOwner.current === currentUser.$id) setLoadState("ready");

      } catch (loadError) {
        console.error("Unable to load the study report:", loadError);
        if (active) setLoadState("error");
      }
    }

    void loadReport();
    return () => { active = false; reportOwner.current = null; };
  }, []);

  // The report contains private schedule data. Re-check the Appwrite session
  // whenever the page becomes active so a sign-out in another tab cannot leave
  // the last report visible indefinitely.
  useEffect(() => {
    if (!user) return;
    const userId = user.$id;
    const previousCampusId = parseCampusId(user.prefs?.campusId);
    let active = true;
    let verifying = false;

    async function verifySession() {
      if (verifying) return;
      verifying = true;
      try {
        const currentUser = await getCurrentUser();
        if (!active) return;
        if (currentUser && currentUser.$id === userId) {
          const currentCampusId = parseCampusId(currentUser.prefs?.campusId);
          if (currentCampusId === RANGSIT_CAMPUS_ID) {
            if (previousCampusId !== RANGSIT_CAMPUS_ID) window.location.reload();
            return;
          }
          if (previousCampusId !== RANGSIT_CAMPUS_ID) return;
          reportOwner.current = null;
          setUser(currentUser);
          setCourses([]);
          setExemptedCourses([]);
          setLoadState("unsupported-campus");
          return;
        }
        reportOwner.current = null;
        setUser(null);
        setCourses([]);
        setExemptedCourses([]);
        setLoadState("signed-out");
      } catch {
        // Keep the already-loaded report visible during a transient network
        // failure; the next focus/visibility event will retry the check.
      } finally {
        verifying = false;
      }
    }

    const handleFocus = () => { void verifySession(); };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void verifySession();
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      active = false;
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [user]);

  return (
    <div className={styles.reportShell} lang={language}>
      <SiteNavbar className={styles.reportHeader} language={language}>
        <div className={navbarStyles.headerActions}>
          <Link aria-label={labels.back} className={navbarStyles.navigationAction} href="/">
            <ArrowLeft aria-hidden="true" size={16} />
            <span className={navbarStyles.navigationActionLabel}>{labels.back}</span>
          </Link>
          {loadState === "ready" && user && hasAcceptedAccuracyNotice && (
            <button aria-label={labels.print} className={navbarStyles.navigationAction} onClick={() => window.print()} type="button">
              <Printer aria-hidden="true" size={15} />
              <span className={navbarStyles.navigationActionLabel}>{labels.print}</span>
            </button>
          )}
          <ThemeToggle language={language} />
          <button
            aria-label={labels.language}
            className={navbarStyles.navigationAction}
            onClick={() => setLanguage((current) => current === "th" ? "en" : "th")}
            type="button"
          >
            <Languages aria-hidden="true" size={15} />
            <span>{language === "th" ? "EN" : "ไทย"}</span>
          </button>
        </div>
      </SiteNavbar>

      <main className={styles.reportMain}>
        <div className={styles.reportIntro}>
          <span><GraduationCap aria-hidden="true" size={22} /></span>
          <div>
            <h1>{labels.title}</h1>
            <p>{labels.subtitle}</p>
          </div>
        </div>

        {loadState === "loading" && (
          <div aria-live="polite" className={styles.stateCard} role="status">
            <LoaderCircle aria-hidden="true" className={styles.spinner} size={22} />
            <span>{labels.loading}</span>
          </div>
        )}

        {loadState === "signed-out" && (
          <div className={styles.stateCard}>
            <span className={styles.stateIcon}><LockKeyhole aria-hidden="true" size={21} /></span>
            <div>
              <h2>{labels.signInTitle}</h2>
              <p>{labels.signInHint}</p>
              <Link className={styles.stateAction} href="/?account=1">{labels.openAccount}</Link>
            </div>
          </div>
        )}

        {loadState === "unsupported-campus" && (
          <div aria-live="polite" className={styles.stateCard} role="status">
            <span className={styles.stateIcon}><TriangleAlert aria-hidden="true" size={21} /></span>
            <div>
              <h2>{labels.unsupportedCampusTitle}</h2>
              <p>{labels.unsupportedCampusHint}</p>
              <Link className={styles.stateAction} href="/?account=1">{labels.openAccount}</Link>
            </div>
          </div>
        )}

        {loadState === "error" && (
          <div aria-live="assertive" className={styles.stateCard} role="alert">
            <span className={styles.stateIcon}><TriangleAlert aria-hidden="true" size={21} /></span>
            <div>
              <h2>{labels.errorTitle}</h2>
              <p>{labels.errorHint}</p>
              <Link className={styles.stateAction} href="/">{labels.retry}</Link>
            </div>
          </div>
        )}

        {loadState === "ready" && user && (
          <>
            <aside aria-labelledby="accuracy-notice-title" className={styles.accuracyNotice}>
              <span aria-hidden="true" className={styles.accuracyNoticeIcon}><TriangleAlert size={20} /></span>
              <div className={styles.accuracyNoticeContent}>
                <h2 id="accuracy-notice-title">{labels.accuracyTitle}</h2>
                <p>{labels.accuracyDescription}</p>
                {!hasAcceptedAccuracyNotice && (
                  <label className={styles.accuracyAgreement}>
                    <input checked={hasConfirmedAccuracyNotice} onChange={(event) => setHasConfirmedAccuracyNotice(event.target.checked)} type="checkbox" />
                    <span>{labels.accuracyAgreement}</span>
                  </label>
                )}
                <div className={styles.accuracyNoticeActions}>
                  {!hasAcceptedAccuracyNotice && (
                    <button
                      className={styles.accuracyContinue}
                      disabled={!hasConfirmedAccuracyNotice}
                      onClick={() => {
                        const key = `${REPORT_ACCURACY_STORAGE_PREFIX}:${user.$id}`;
                        try {
                          window.localStorage.setItem(key, "true");
                        } catch {
                          // The acknowledgement still applies for this visit.
                        }
                        setHasAcceptedAccuracyNotice(true);
                      }}
                      type="button"
                    >
                      <Check aria-hidden="true" size={16} />
                      {labels.acceptAccuracy}
                    </button>
                  )}
                  <button className={styles.accuracyReportAction} onClick={() => setShowFeedbackModal(true)} type="button">
                    {labels.reportAccuracy}
                  </button>
                </div>
              </div>
            </aside>
            {hasAcceptedAccuracyNotice && (
              <GraduationProgress
                key={user.$id}
                courses={courses}
                exemptedCourses={exemptedCourses}
                language={language}
                onUserUpdated={setUser}
                user={user}
              />
            )}
          </>
        )}
      </main>
      {showFeedbackModal && (
        <FeedbackModal
          initialCategory="course-data"
          isOpen
          language={language}
          onClose={() => setShowFeedbackModal(false)}
        />
      )}
    </div>
  );
}
