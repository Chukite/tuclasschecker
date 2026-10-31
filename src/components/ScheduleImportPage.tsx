"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  CircleAlert,
  CloudOff,
  FileCheck2,
  GraduationCap,
  Languages,
  LoaderCircle,
  Merge,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  loadImportScheduleContext,
  persistConfirmedScheduleImport,
  type ImportScheduleContext,
} from "@/lib/schedule-import-persistence";
import {
  createScheduleImportPreview,
  MaintenanceModeError,
  resolveSeedCourseReferences,
  type ImportMetadataChange,
  type ImportMode,
  type PlanConflict,
  type ScheduleImportPreview,
  type SharedPlanConflict,
} from "@/lib/schedule-import";
import { readScheduleSeedFromFragment, ScheduleSeedError } from "@/lib/schedule-seed";
import type { ExemptedCourse, Language, PlannedCourse } from "@/lib/types";
import styles from "./ScheduleImportPage.module.css";
import ThemeToggle from "@/components/ThemeToggle";
import navbarStyles from "@/components/SiteNavbar.module.css";
import SiteNavbar from "@/components/SiteNavbar";

type PagePhase = "loading" | "preview" | "saving" | "success" | "error";
type ImportErrorCode = "invalid" | "unsupported" | "too-large" | "empty" | "resolution" | "storage";

const copy = {
  th: {
    back: "กลับไปหน้าจัดตาราง",
    eyebrow: "ตรวจสอบแผนการเรียนที่แชร์",
    title: "ตรวจแผนที่แชร์มา\nก่อนเพิ่มลงตารางของคุณ",
    subtitle: "ลิงก์นี้ยังไม่ได้แก้ไขข้อมูลใด ๆ ระบบกำลังเทียบกับข้อมูลรายวิชาล่าสุดและแผนที่บันทึกอยู่ในเครื่องนี้",
    loadingTitle: "กำลังเตรียมตัวอย่างแผน",
    loadingHint: "กำลังค้นหารายวิชาล่าสุดและเทียบกับแผนของคุณ",
    resolved: "ตรวจแล้ว",
    of: "จาก",
    cloudWarning: "เชื่อมต่อคลาวด์ไม่ได้ กำลังใช้แผนล่าสุดที่บันทึกในเครื่อง และการนำเข้ายังบันทึกในเครื่องได้",
    invalidTitle: "เปิดตัวอย่างแผนนี้ไม่ได้",
    invalid: "Seed ในลิงก์ไม่ถูกต้องหรือเสียหาย",
    unsupported: "Seed เวอร์ชันนี้ยังไม่รองรับ",
    tooLarge: "Seed มีขนาดใหญ่เกินขีดจำกัดที่อนุญาต",
    empty: "Seed นี้ไม่มีรายวิชาหรือวิชาที่ได้รับการยกเว้นให้ตรวจสอบ",
    resolution: "ไม่สามารถเตรียมตัวอย่างแผนได้ กรุณาลองใหม่เมื่อเชื่อมต่อข้อมูลรายวิชาได้",
    storage: "ไม่สามารถบันทึกแผนในเบราว์เซอร์นี้ได้ พื้นที่จัดเก็บอาจไม่พร้อมใช้งาน",
    safeExit: "คุณสามารถกลับหน้าจัดตารางได้โดยไม่มีข้อมูลเปลี่ยนแปลง",
    retry: "ลองเปิดลิงก์อีกครั้ง",
    summaryTitle: "สรุปก่อนนำเข้า",
    summaryHint: "ทุกตัวเลขด้านล่างเป็นเพียงตัวอย่าง จนกว่าคุณจะกดยืนยัน",
    additions: "วิชาที่จะเพิ่ม",
    exemptedCourses: "วิชาที่ได้รับการยกเว้น",
    exemptedAdditions: "รายการที่จะเพิ่มเป็นวิชาที่ได้รับการยกเว้น",
    exemptedDuplicates: "ได้รับการยกเว้นอยู่แล้ว",
    movedFromPlan: "จะนำออกจากแผนการเรียน",
    missingExempted: "วิชาที่ได้รับการยกเว้นที่ไม่พบ",
    replacements: "วิชาที่จะเปลี่ยนกลุ่ม",
    duplicates: "วิชาซ้ำที่จะข้าม",
    missing: "วิชาที่ไม่พบ",
    destination: "ปลายทาง",
    studyYear: "ชั้นปี",
    term: "ภาค",
    section: "กลุ่ม",
    noItems: "ไม่มีรายการในหมวดนี้",
    existingSection: "กลุ่มเดิม",
    sharedSection: "กลุ่มที่แชร์",
    latestUnavailable: "ไม่พบจากข้อมูลล่าสุด",
    lookupFailed: "ค้นหาข้อมูลล่าสุดไม่สำเร็จ",
    metadata: "ข้อมูลรายวิชาที่เปลี่ยน",
    metadataHint: "รายการเหล่านี้จะอัปเดตเป็นข้อมูลล่าสุดเมื่อยืนยัน",
    reference: "รหัสอ้างอิง",
    nameTh: "ชื่อไทย",
    nameEn: "ชื่ออังกฤษ",
    credits: "หน่วยกิต",
    studyTime: "เวลาเรียน / ห้อง",
    testTime: "เวลาสอบ / ห้อง",
    campus: "ศูนย์",
    instructor: "ผู้สอน",
    note: "หมายเหตุ",
    conflicts: "ตรวจวิชาชนกัน",
    conflictsHint: "แยกความขัดแย้งในแผนที่แชร์ ออกจากความขัดแย้งใหม่ที่จะเกิดเมื่อรวมกับแผนปัจจุบัน",
    sharedConflicts: "วิชาชนกันภายในแผนที่แชร์",
    newClassConflicts: "เวลาเรียนชนใหม่หลังรวมแผน",
    newExamConflicts: "เวลาสอบชนใหม่หลังรวมแผน",
    existingConflict: "มีอยู่ในแผนเดิม",
    sharedConflict: "อยู่ในแผนที่แชร์",
    newConflict: "เกิดใหม่หลังรวม",
    currentConflicts: "แผนปัจจุบันมีรายการชนอยู่แล้ว",
    importMode: "เลือกวิธีนำเข้า",
    merge: "รวมกับแผนของฉัน",
    mergeHint: "เก็บวิชาอื่นไว้ เพิ่มหรือเปลี่ยนวิชาที่ตรงกัน และใช้สถานะวิชาที่ได้รับการยกเว้นจาก Seed",
    replace: "แทนที่ทั้งแผนของฉัน",
    replaceHint: "แทนที่แผนและรายการวิชาที่ได้รับการยกเว้นด้วยข้อมูลที่ค้นพบจากลิงก์นี้",
    resultCourses: "วิชาหลังนำเข้า",
    resultExemptions: "วิชาที่ยกเว้นหลังนำเข้า",
    confirmMerge: "ยืนยันและรวมแผน",
    continueReplace: "ดำเนินการแทนที่ทั้งแผน",
    destructiveTitle: "ยืนยันอีกครั้ง: ลบแผนปัจจุบันทั้งหมด?",
    destructiveHint: "การดำเนินการนี้จะแทนที่แผนและรายการวิชาที่ได้รับการยกเว้นในเครื่องและบัญชีของคุณ",
    cancel: "ยกเลิก",
    confirmReplace: "ใช่ แทนที่ทั้งแผน",
    saving: "กำลังบันทึกในเครื่อง",
    successTitle: "นำเข้าแผนแล้ว",
    successLocal: "แผนใหม่ถูกบันทึกในเครื่องนี้แล้ว",
    successCloud: "และซิงก์กับบัญชีของคุณแล้ว",
    successCloudError: "คลาวด์ยังซิงก์ไม่ได้ แต่แผนล่าสุดปลอดภัยอยู่ในเครื่องและจะลองใหม่ภายหลัง",
    openPlanner: "เปิดแผนของฉัน",
  },
  en: {
    back: "Back to planner",
    eyebrow: "Shared study plan",
    title: "Review the shared plan\nbefore it touches your schedule.",
    subtitle: "Nothing has changed yet. This page compares the seed with the latest course data and the plan stored for this browser.",
    loadingTitle: "Preparing your plan preview",
    loadingHint: "Finding the latest course details and comparing them with your plan.",
    resolved: "Resolved",
    of: "of",
    cloudWarning: "Cloud data is unavailable. This preview uses the latest plan saved on this device, and confirmation can still save locally.",
    invalidTitle: "This shared plan cannot be previewed",
    invalid: "The seed in this link is malformed or damaged.",
    unsupported: "This seed version is not supported.",
    tooLarge: "This seed exceeds the allowed size limit.",
    empty: "This seed contains no courses or exemptions to review.",
    resolution: "The preview could not be prepared. Try again when current course data is available.",
    storage: "The plan could not be saved in this browser. Local storage may be unavailable.",
    safeExit: "You can return to the planner without changing any data.",
    retry: "Open the link again",
    summaryTitle: "Import manifest",
    summaryHint: "Everything below is only a preview until you explicitly confirm.",
    additions: "Courses to add",
    exemptedCourses: "Exempted courses",
    exemptedAdditions: "To mark as exempted",
    exemptedDuplicates: "Already exempted",
    movedFromPlan: "Will be removed from planned courses",
    missingExempted: "Exempted courses not found",
    replacements: "Sections to replace",
    duplicates: "Exact duplicates skipped",
    missing: "Courses not found",
    destination: "Destination",
    studyYear: "Year",
    term: "Term",
    section: "Section",
    noItems: "No courses in this category.",
    existingSection: "Existing section",
    sharedSection: "Shared section",
    latestUnavailable: "Not found in latest data",
    lookupFailed: "Latest lookup unavailable",
    metadata: "Changed course metadata",
    metadataHint: "These stored details will be refreshed to the latest values if you confirm.",
    reference: "Course reference",
    nameTh: "Thai name",
    nameEn: "English name",
    credits: "Credits",
    studyTime: "Class time / room",
    testTime: "Exam time / room",
    campus: "Campus",
    instructor: "Instructor",
    note: "Registration note",
    conflicts: "Conflict review",
    conflictsHint: "Conflicts inside the shared plan are separated from new conflicts introduced by merging it with your current plan.",
    sharedConflicts: "Conflicts inside the shared plan",
    newClassConflicts: "New class conflicts after merge",
    newExamConflicts: "New exam conflicts after merge",
    existingConflict: "Already in current plan",
    sharedConflict: "Inside shared plan",
    newConflict: "New after merge",
    currentConflicts: "conflicts already exist in the current plan",
    importMode: "Choose how to import",
    merge: "Merge with my current plan",
    mergeHint: "Keep unrelated courses, update matching courses, and apply exempted-course changes from the seed.",
    replace: "Replace my entire plan",
    replaceHint: "Replace the study plan and exempted courses with the entries resolved from this link.",
    resultCourses: "courses after import",
    resultExemptions: "exempted after import",
    confirmMerge: "Confirm and merge plan",
    continueReplace: "Continue to full replacement",
    destructiveTitle: "Confirm again: remove your entire current plan?",
    destructiveHint: "This replaces the study plan and exempted-course list saved on this device and in your account.",
    cancel: "Cancel",
    confirmReplace: "Yes, replace my entire plan",
    saving: "Saving locally",
    successTitle: "Plan imported",
    successLocal: "The updated plan is saved on this device",
    successCloud: "and synced to your account.",
    successCloudError: "Cloud sync is still unavailable, but the latest plan is safe on this device and can retry later.",
    openPlanner: "Open my plan",
  },
};

function destination(course: Pick<PlannedCourse, "planYear" | "planTerm">, language: Language) {
  return language === "th"
    ? `ชั้นปี ${course.planYear} · ภาค ${course.planTerm}`
    : `Year ${course.planYear} · Term ${course.planTerm}`;
}

function CourseIdentity({ course, language }: { course: PlannedCourse; language: Language }) {
  const name = language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh;
  return <div className={styles.courseIdentity}><strong>{course.code}</strong><span>{name}</span><small>{destination(course, language)}</small></div>;
}

function ExemptedCourseIdentity({ course, language }: { course: ExemptedCourse; language: Language }) {
  const name = language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh;
  const term = language === "th"
    ? `ปีการศึกษา ${course.academicYear} · ภาค ${course.semester}`
    : `AY ${course.academicYear} · Term ${course.semester}`;
  return <div className={styles.courseIdentity}><strong>{course.code}</strong><span>{name}</span><small>{term}</small></div>;
}

function EmptyCategory({ text }: { text: string }) {
  return <p className={styles.emptyCategory}>{text}</p>;
}

function ConflictList({
  conflicts,
  emptyText,
  language,
  status,
}: {
  conflicts: Array<PlanConflict | SharedPlanConflict>;
  emptyText: string;
  language: Language;
  status: (conflict: PlanConflict | SharedPlanConflict) => string;
}) {
  if (conflicts.length === 0) return <EmptyCategory text={emptyText} />;
  return <div className={styles.conflictList}>{conflicts.map((conflict) => (
    <article key={conflict.id}>
      <div><strong>{conflict.first}</strong><span>×</span><strong>{conflict.second}</strong></div>
      <p>{conflict.detail}</p>
      <footer><span>{destination(conflict, language)}</span><b>{status(conflict)}</b></footer>
    </article>
  ))}</div>;
}

export default function ScheduleImportPage() {
  const [language, setLanguage] = useState<Language>("th");
  const [phase, setPhase] = useState<PagePhase>("loading");
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [preview, setPreview] = useState<ScheduleImportPreview | null>(null);
  const [context, setContext] = useState<ImportScheduleContext | null>(null);
  const [errorCode, setErrorCode] = useState<ImportErrorCode>("invalid");
  const [mode, setMode] = useState<ImportMode>("merge");
  const [showDestructiveConfirmation, setShowDestructiveConfirmation] = useState(false);
  const [cloudResult, setCloudResult] = useState<"not-requested" | "saved" | "error">("not-requested");
  const destructiveConfirmRef = useRef<HTMLButtonElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const t = copy[language];

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    async function preparePreview() {
      try {
        const { references, exemptedReferences = [] } = readScheduleSeedFromFragment(window.location.hash);
        if (references.length + exemptedReferences.length === 0) {
          setErrorCode("empty");
          setPhase("error");
          return;
        }
        const [nextContext, resolution] = await Promise.all([
          loadImportScheduleContext(),
          resolveSeedCourseReferences(references, {
            exemptedReferences,
            concurrency: 4,
            signal: controller.signal,
            onProgress: (completed, total) => {
              if (mounted) setProgress({ completed, total });
            },
          }),
        ]);
        if (!mounted) return;
        setContext(nextContext);
        setLanguage(nextContext.schedule.language);
        setPreview(createScheduleImportPreview(
          nextContext.schedule.courses,
          resolution,
          nextContext.schedule.exemptedCourses ?? [],
        ));
        setPhase("preview");
      } catch (error) {
        if (!mounted || (error instanceof Error && error.name === "AbortError")) return;
        if (error instanceof MaintenanceModeError) {
          window.location.replace("/under-update");
          return;
        }
        if (error instanceof ScheduleSeedError) {
          setErrorCode(error.code === "unsupported" ? "unsupported" : error.code === "too-large" || error.code === "too-many-courses" ? "too-large" : "invalid");
        } else {
          setErrorCode("resolution");
        }
        setPhase("error");
      }
    }

    void preparePreview();
    return () => {
      mounted = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (showDestructiveConfirmation) destructiveConfirmRef.current?.focus();
  }, [showDestructiveConfirmation]);

  useEffect(() => {
    if (phase === "success") successRef.current?.focus();
  }, [phase]);

  const resultCourses = useMemo(() => {
    if (!preview) return [];
    return mode === "merge" ? preview.mergeResult : preview.replaceResult;
  }, [mode, preview]);
  const resultExemptedCourses = useMemo(() => {
    if (!preview) return [];
    return mode === "merge" ? preview.mergeExemptedResult : preview.replaceExemptedResult;
  }, [mode, preview]);

  const metadataLabels = t as Record<string, string>;
  const classMergeConflicts = preview?.introducedMergeConflicts.filter((conflict) => conflict.kind === "class") ?? [];
  const examMergeConflicts = preview?.introducedMergeConflicts.filter((conflict) => conflict.kind === "exam") ?? [];
  const movedToExemptedCodes = new Set(preview?.coursesMovedToExempted.map((course) => course.code) ?? []);
  const exemptedDuplicateCodes = new Set(preview?.exemptedDuplicates.map((course) => course.code) ?? []);

  async function confirmImport() {
    if (!preview || !context || (preview.importedCourses.length === 0 && preview.importedExemptedCourses.length === 0)) return;
    if (mode === "replace" && !showDestructiveConfirmation) {
      setShowDestructiveConfirmation(true);
      return;
    }

    setPhase("saving");
    const firstImported = preview.importedCourses[0];
    try {
      const result = await persistConfirmedScheduleImport({
        user: context.user,
        localUserId: context.localUserId,
        schedule: {
          courses: resultCourses,
          exemptedCourses: resultExemptedCourses,
          activePlanYear: firstImported?.planYear ?? context.schedule.activePlanYear,
          activePlanTerm: firstImported?.planTerm ?? context.schedule.activePlanTerm,
          language: context.schedule.language,
        },
      });
      setCloudResult(result.cloudStatus);
      window.history.replaceState(null, "", "/import");
      setPhase("success");
    } catch {
      setErrorCode("storage");
      setPhase("error");
    }
  }

  const errorMessage = errorCode === "unsupported"
    ? t.unsupported
    : errorCode === "too-large"
      ? t.tooLarge
      : errorCode === "empty"
        ? t.empty
        : errorCode === "resolution"
          ? t.resolution
          : errorCode === "storage"
            ? t.storage
            : t.invalid;

  return (
    <div className={styles.pageShell}>
      <SiteNavbar language={language}>
        <nav aria-label={language === "th" ? "การนำทาง" : "Navigation"} className={navbarStyles.actionsNav}>
          <ThemeToggle language={language} />
          <Link aria-label={t.back} className={navbarStyles.navigationAction} href="/"><ArrowLeft size={16} /><span className={navbarStyles.navigationActionLabel}>{t.back}</span></Link>
          <button aria-label={language === "th" ? "เปลี่ยนภาษา" : "Change language"} className={navbarStyles.navigationAction} onClick={() => setLanguage(language === "th" ? "en" : "th")} type="button"><Languages size={16} /><span>{language === "th" ? "EN" : "ไทย"}</span></button>
        </nav>
      </SiteNavbar>

      <main>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}><FileCheck2 size={16} />{t.eyebrow}</p>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>
          <aside className={styles.routeCard}>
            <span><Check size={15} />Seed</span>
            <i aria-hidden="true" />
            <span><ShieldCheck size={15} />{language === "th" ? "ตัวอย่าง" : "Preview"}</span>
            <i aria-hidden="true" />
            <span><GraduationCap size={15} />{language === "th" ? "แผนของฉัน" : "My plan"}</span>
          </aside>
        </section>

        {phase === "loading" && <section aria-live="polite" aria-busy="true" className={styles.stateCard} role="status">
          <span className={styles.stateIcon}><LoaderCircle className={styles.spinner} size={27} /></span>
          <div><h2>{t.loadingTitle}</h2><p>{t.loadingHint}</p></div>
          <div className={styles.progressBlock}>
            <span>{t.resolved} {progress.completed} {t.of} {progress.total || "—"}</span>
            <progress max={Math.max(progress.total, 1)} value={progress.completed} />
          </div>
        </section>}

        {phase === "error" && <section className={`${styles.stateCard} ${styles.errorCard}`} role="alert">
          <span className={styles.stateIcon}><CircleAlert size={27} /></span>
          <div><h2>{t.invalidTitle}</h2><p>{errorMessage}</p><small>{t.safeExit}</small></div>
          <div className={styles.errorActions}><Link href="/"><ArrowLeft size={16} />{t.back}</Link><button onClick={() => window.location.reload()} type="button"><RefreshCw size={16} />{t.retry}</button></div>
        </section>}

        {(phase === "preview" || phase === "saving") && preview && context && <div className={styles.previewLayout}>
          {context.cloudStatus === "unavailable" && <aside className={styles.cloudWarning} role="status"><CloudOff size={19} /><span>{t.cloudWarning}</span></aside>}

          <section className={styles.manifestCard} aria-labelledby="manifest-title">
            <header className={styles.sectionHeader}><div><span>01</span><div><h2 id="manifest-title">{t.summaryTitle}</h2><p>{t.summaryHint}</p></div></div></header>
            <div className={styles.summaryGrid}>
              <div><strong>{preview.additions.length}</strong><span>{t.additions}</span></div>
              <div><strong>{preview.replacements.length}</strong><span>{t.replacements}</span></div>
              <div><strong>{preview.duplicates.length}</strong><span>{t.duplicates}</span></div>
              <div><strong>{preview.missing.length}</strong><span>{t.missing}</span></div>
              <div><strong>{preview.importedExemptedCourses.length}</strong><span>{t.exemptedCourses}</span></div>
            </div>

            <div className={styles.categoryGrid}>
              <section className={styles.category}>
                <h3><span className={styles.addDot} />{t.additions}<b>{preview.additions.length}</b></h3>
                {preview.additions.length ? <div className={styles.courseList}>{preview.additions.map((course) => <article key={`add-${course.planYear}-${course.planTerm}-${course.code}`}><CourseIdentity course={course} language={language} /><span>{t.section} {course.section}</span></article>)}</div> : <EmptyCategory text={t.noItems} />}
              </section>
              <section className={styles.category}>
                <h3><span className={styles.replaceDot} />{t.replacements}<b>{preview.replacements.length}</b></h3>
                {preview.replacements.length ? <div className={styles.courseList}>{preview.replacements.map(({ current, incoming }) => <article key={`replace-${incoming.planYear}-${incoming.planTerm}-${incoming.code}`}><CourseIdentity course={incoming} language={language} /><div className={styles.sectionSwap}><span>{t.existingSection} <b>{current.section}</b></span><ArrowRight size={15} /><span>{t.sharedSection} <b>{incoming.section}</b></span></div></article>)}</div> : <EmptyCategory text={t.noItems} />}
              </section>
              <section className={styles.category}>
                <h3><span className={styles.duplicateDot} />{t.duplicates}<b>{preview.duplicates.length}</b></h3>
                {preview.duplicates.length ? <div className={styles.courseList}>{preview.duplicates.map((course) => <article key={`duplicate-${course.planYear}-${course.planTerm}-${course.code}`}><CourseIdentity course={course} language={language} /><span>{t.section} {course.section}</span></article>)}</div> : <EmptyCategory text={t.noItems} />}
              </section>
              <section className={styles.category}>
                <h3><span className={styles.missingDot} />{t.missing}<b>{preview.missing.length}</b></h3>
                {preview.missing.length ? <div className={styles.courseList}>{preview.missing.map(({ reference, reason }) => <article key={`missing-${reference.planYear}-${reference.planTerm}-${reference.code}-${reference.section}`}><div className={styles.courseIdentity}><strong>{reference.code}</strong><span>{t.section} {reference.section}</span><small>{destination(reference, language)}</small></div><span>{reason === "lookup-failed" ? t.lookupFailed : t.latestUnavailable}</span></article>)}</div> : <EmptyCategory text={t.noItems} />}
              </section>
              <section className={styles.category}>
                <h3><span className={styles.exemptedDot} />{t.exemptedCourses}<b>{preview.importedExemptedCourses.length}</b></h3>
                {preview.importedExemptedCourses.length ? <div className={styles.courseList}>{preview.importedExemptedCourses.map((course) => (
                  <article key={`exempted-${course.code}`}>
                    <ExemptedCourseIdentity course={course} language={language} />
                    <span>{movedToExemptedCodes.has(course.code) ? t.movedFromPlan : exemptedDuplicateCodes.has(course.code) ? t.exemptedDuplicates : t.exemptedAdditions}</span>
                  </article>
                ))}</div> : <EmptyCategory text={t.noItems} />}
                {preview.missingExempted.length > 0 && <>
                  <h3 className={styles.subcategoryTitle}>{t.missingExempted}<b>{preview.missingExempted.length}</b></h3>
                  <div className={styles.courseList}>{preview.missingExempted.map(({ reference, reason }) => <article key={`missing-exempted-${reference.code}`}>
                    <div className={styles.courseIdentity}><strong>{reference.code}</strong><span>{reference.section}</span><small>{language === "th" ? `ปีการศึกษา ${reference.academicYear} · ภาค ${reference.semester}` : `AY ${reference.academicYear} · Term ${reference.semester}`}</small></div>
                    <span>{reason === "lookup-failed" ? t.lookupFailed : t.latestUnavailable}</span>
                  </article>)}</div>
                </>}
              </section>
            </div>
          </section>

          <section className={styles.manifestCard} aria-labelledby="metadata-title">
            <header className={styles.sectionHeader}><div><span>02</span><div><h2 id="metadata-title">{t.metadata}</h2><p>{t.metadataHint}</p></div></div><b>{preview.metadataChanges.length}</b></header>
            {preview.metadataChanges.length ? <div className={styles.metadataList}>{preview.metadataChanges.map((change: ImportMetadataChange) => <article key={`metadata-${change.incoming.planYear}-${change.incoming.planTerm}-${change.incoming.code}`}><CourseIdentity course={change.incoming} language={language} /><div>{change.differences.map((difference) => <span key={difference.field}><b>{metadataLabels[difference.field]}</b><small>{String(difference.before || "—")} → {String(difference.after || "—")}</small></span>)}</div></article>)}</div> : <EmptyCategory text={t.noItems} />}
          </section>

          <section className={styles.manifestCard} aria-labelledby="conflicts-title">
            <header className={styles.sectionHeader}><div><span>03</span><div><h2 id="conflicts-title">{t.conflicts}</h2><p>{t.conflictsHint}</p></div></div></header>
            {preview.existingConflicts.length > 0 && <p className={styles.existingConflictNote}><AlertTriangle size={15} />{preview.existingConflicts.length} {t.currentConflicts}</p>}
            <div className={styles.conflictColumns}>
              <section><h3>{t.sharedConflicts}<b>{preview.sharedPlanConflicts.length}</b></h3><ConflictList conflicts={preview.sharedPlanConflicts} emptyText={t.noItems} language={language} status={(conflict) => "status" in conflict && conflict.status === "existing" ? t.existingConflict : t.sharedConflict} /></section>
              <section><h3>{t.newClassConflicts}<b>{classMergeConflicts.length}</b></h3><ConflictList conflicts={classMergeConflicts} emptyText={t.noItems} language={language} status={() => t.newConflict} /></section>
              <section><h3>{t.newExamConflicts}<b>{examMergeConflicts.length}</b></h3><ConflictList conflicts={examMergeConflicts} emptyText={t.noItems} language={language} status={() => t.newConflict} /></section>
            </div>
          </section>

          <section className={`${styles.manifestCard} ${styles.modeCard}`} aria-labelledby="mode-title">
            <header className={styles.sectionHeader}><div><span>04</span><div><h2 id="mode-title">{t.importMode}</h2></div></div></header>
            <fieldset className={styles.modeOptions}>
              <legend className={styles.srOnly}>{t.importMode}</legend>
              <label className={mode === "merge" ? styles.modeSelected : ""}><input checked={mode === "merge"} name="import-mode" onChange={() => { setMode("merge"); setShowDestructiveConfirmation(false); }} type="radio" value="merge" /><span><Merge size={20} /><strong>{t.merge}</strong><small>{t.mergeHint}</small><b>{preview.mergeResult.length} {t.resultCourses}</b><b>{preview.mergeExemptedResult.length} {t.resultExemptions}</b></span></label>
              <label className={mode === "replace" ? styles.modeSelected : ""}><input checked={mode === "replace"} name="import-mode" onChange={() => setMode("replace")} type="radio" value="replace" /><span><AlertTriangle size={20} /><strong>{t.replace}</strong><small>{t.replaceHint}</small><b>{preview.replaceResult.length} {t.resultCourses}</b><b>{preview.replaceExemptedResult.length} {t.resultExemptions}</b></span></label>
            </fieldset>

            {showDestructiveConfirmation && mode === "replace" && <section aria-labelledby="destructive-title" className={styles.destructiveConfirm} role="alertdialog"><AlertTriangle size={23} /><div><h3 id="destructive-title">{t.destructiveTitle}</h3><p>{t.destructiveHint}</p><div><button onClick={() => setShowDestructiveConfirmation(false)} type="button">{t.cancel}</button><button onClick={() => void confirmImport()} ref={destructiveConfirmRef} type="button">{t.confirmReplace}</button></div></div></section>}

            {!showDestructiveConfirmation && <button className={styles.confirmButton} disabled={phase === "saving" || (preview.importedCourses.length === 0 && preview.importedExemptedCourses.length === 0)} onClick={() => void confirmImport()} type="button">{phase === "saving" ? <LoaderCircle className={styles.spinner} size={18} /> : <BookOpenCheck size={18} />}{phase === "saving" ? t.saving : mode === "merge" ? t.confirmMerge : t.continueReplace}</button>}
          </section>
        </div>}

        {phase === "success" && <section aria-live="polite" className={`${styles.stateCard} ${styles.successCard}`} role="status">
          <span className={styles.stateIcon}><Check size={28} /></span>
          <div><h2 ref={successRef} tabIndex={-1}>{t.successTitle}</h2><p>{t.successLocal} {cloudResult === "saved" ? t.successCloud : cloudResult === "error" ? t.successCloudError : "."}</p></div>
          <Link className={styles.openPlannerButton} href="/"><GraduationCap size={17} />{t.openPlanner}</Link>
        </section>}
      </main>
    </div>
  );
}
