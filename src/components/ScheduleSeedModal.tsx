"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ClipboardCopy, Eye, FileInput, KeyRound, Link2, Share2, X } from "lucide-react";
import { createScheduleSeed, createScheduleShareUrl, readScheduleSeed } from "@/lib/schedule-seed";
import type { Language, PlannedCourse } from "@/lib/types";
import styles from "./Planner.module.css";

type ScheduleSeedModalProps = {
  courses: PlannedCourse[];
  initialMode?: "export" | "import";
  isOpen: boolean;
  language: Language;
  onClose: () => void;
  onImport: (courses: PlannedCourse[]) => void;
};

export default function ScheduleSeedModal({ courses, initialMode = "export", isOpen, language, onClose }: ScheduleSeedModalProps) {
  const [mode, setMode] = useState<"export" | "import">(initialMode);
  const [seedInput, setSeedInput] = useState("");
  const [activeAction, setActiveAction] = useState<"seed" | "link" | "share" | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const seed = useMemo(() => createScheduleSeed(courses), [courses]);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, onClose]);

  const labels = language === "th" ? {
    title: "ส่งต่อแผนการเรียนด้วย Seed",
    hint: "Seed มีเฉพาะรหัสรายวิชา กลุ่ม และตำแหน่งในแผน 4 ปี ไม่มีข้อมูลบัญชีหรือรหัสผ่าน",
    export: "ส่งออก Seed",
    import: "นำเข้า Seed",
    exportHint: `Seed นี้รวมรายวิชาทั้งแผน ${courses.length} วิชา`,
    copySeed: "คัดลอก Seed",
    copyLink: "คัดลอกลิงก์แชร์",
    nativeShare: "แชร์ผ่านแอป",
    copiedSeed: "คัดลอก Seed แล้ว",
    copiedLink: "คัดลอกลิงก์แชร์แล้ว",
    shared: "เปิดเมนูแชร์แล้ว",
    paste: "วาง Seed ที่ได้รับ",
    placeholder: "TUCC1.…",
    importAction: "ตรวจสอบก่อนนำเข้า",
    previewHint: "ระบบจะเปิดหน้าตรวจสอบข้อมูลล่าสุด เวลาเรียน และวิชาชนกันก่อนแก้ไขแผนของคุณ",
    empty: "Seed นี้ไม่มีรายวิชาที่นำเข้าได้",
    invalid: "Seed ไม่ถูกต้องหรือไม่รองรับ",
  } : {
    title: "Share a study plan with a seed",
    hint: "Seeds contain only course, section, and four-year plan references—never account details or passwords.",
    export: "Export seed",
    import: "Import seed",
    exportHint: `This seed contains all ${courses.length} courses in the plan.`,
    copySeed: "Copy Seed",
    copyLink: "Copy Share Link",
    nativeShare: "Share",
    copiedSeed: "Seed copied",
    copiedLink: "Share link copied",
    shared: "Share menu opened",
    paste: "Paste a shared seed",
    placeholder: "TUCC1.…",
    importAction: "Review before importing",
    previewHint: "You will review current course data, schedule changes, and conflicts before anything modifies your plan.",
    empty: "This seed has no courses that can be imported.",
    invalid: "This seed is invalid or unsupported.",
  };

  async function copyValue(value: string, action: "seed" | "link", successMessage: string) {
    setActiveAction(action);
    setIsError(false);
    try {
      await navigator.clipboard.writeText(value);
      setMessage(successMessage);
      window.setTimeout(() => setMessage(""), 1800);
    } catch {
      setIsError(true);
      setMessage(language === "th" ? "คัดลอกไม่สำเร็จ กรุณาเลือกข้อความแล้วคัดลอกเอง" : "Copy failed. Select the text and copy it manually.");
    } finally {
      setActiveAction(null);
    }
  }

  async function shareSchedule() {
    setActiveAction("share");
    setIsError(false);
    try {
      const url = createScheduleShareUrl(window.location.origin, seed);
      await navigator.share({
        title: "TU Class Check",
        text: language === "th" ? "แผนการเรียนจาก TU Class Check" : "A study plan from TU Class Check",
        url,
      });
      setMessage(labels.shared);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        setIsError(true);
        setMessage(language === "th" ? "แชร์ไม่สำเร็จ กรุณาคัดลอกลิงก์แทน" : "Sharing failed. Copy the share link instead.");
      }
    } finally {
      setActiveAction(null);
    }
  }

  function reviewSeed() {
    setMessage("");
    setIsError(false);
    try {
      const references = readScheduleSeed(seedInput);
      if (references.length === 0) throw new Error(labels.empty);
      window.location.assign(createScheduleShareUrl(window.location.origin, seedInput));
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error && error.message === labels.empty ? error.message : labels.invalid);
    }
  }

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className={styles.seedOverlay} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="seed-title" aria-modal="true" className={styles.seedDialog} role="dialog">
        <button aria-label="Close" className={styles.seedClose} onClick={onClose} type="button"><X size={18} /></button>
        <div className={styles.seedHeading}><span><KeyRound size={23} /></span><div><h2 id="seed-title">{labels.title}</h2><p>{labels.hint}</p></div></div>
        <div className={styles.seedTabs} role="tablist">
          <button aria-selected={mode === "export"} className={mode === "export" ? styles.seedTabActive : ""} onClick={() => { setMode("export"); setMessage(""); }} role="tab" type="button"><ClipboardCopy size={15} />{labels.export}</button>
          <button aria-selected={mode === "import"} className={mode === "import" ? styles.seedTabActive : ""} onClick={() => { setMode("import"); setMessage(""); }} role="tab" type="button"><FileInput size={15} />{labels.import}</button>
        </div>

        {mode === "export" ? <div className={styles.seedPanel}>
          <p>{labels.exportHint}</p>
          <textarea aria-label={labels.export} readOnly rows={5} value={seed} />
          <div className={styles.seedActionGrid}>
            <button className={styles.seedPrimary} disabled={!courses.length || activeAction !== null} onClick={() => copyValue(seed, "seed", labels.copiedSeed)} type="button"><ClipboardCopy size={17} />{labels.copySeed}</button>
            <button className={styles.seedSecondary} disabled={!courses.length || activeAction !== null} onClick={() => copyValue(createScheduleShareUrl(window.location.origin, seed), "link", labels.copiedLink)} type="button"><Link2 size={17} />{labels.copyLink}</button>
            {canNativeShare && <button className={styles.seedSecondary} disabled={!courses.length || activeAction !== null} onClick={shareSchedule} type="button"><Share2 size={17} />{labels.nativeShare}</button>}
          </div>
        </div> : <div className={styles.seedPanel}>
          <label>{labels.paste}<textarea onChange={(event) => setSeedInput(event.target.value)} placeholder={labels.placeholder} rows={5} spellCheck={false} value={seedInput} /></label>
          <p className={styles.seedPreviewHint}><Eye size={15} />{labels.previewHint}</p>
          <button className={styles.seedPrimary} disabled={!seedInput.trim()} onClick={reviewSeed} type="button"><FileInput size={17} />{labels.importAction}</button>
        </div>}

        {message && <p aria-live="polite" className={`${styles.seedMessage} ${isError ? styles.seedMessageError : ""}`}>{message}</p>}
      </section>
    </div>,
    document.body,
  );
}
