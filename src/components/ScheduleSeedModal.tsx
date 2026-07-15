"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ClipboardCopy, FileInput, KeyRound, LoaderCircle, X } from "lucide-react";
import { createScheduleSeed, readScheduleSeed } from "@/lib/schedule-seed";
import type { Course, Language, PlannedCourse } from "@/lib/types";
import styles from "./Planner.module.css";

type ScheduleSeedModalProps = {
  courses: PlannedCourse[];
  isOpen: boolean;
  language: Language;
  onClose: () => void;
  onImport: (courses: PlannedCourse[]) => void;
};

export default function ScheduleSeedModal({ courses, isOpen, language, onClose, onImport }: ScheduleSeedModalProps) {
  const [mode, setMode] = useState<"export" | "import">("export");
  const [seedInput, setSeedInput] = useState("");
  const [isCopying, setIsCopying] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const seed = useMemo(() => createScheduleSeed(courses), [courses]);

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
    copy: "คัดลอก Seed",
    copied: "คัดลอก Seed แล้ว",
    paste: "วาง Seed ที่ได้รับ",
    placeholder: "TUCC1.…",
    importAction: "นำเข้ารายวิชา",
    imported: "นำเข้าแล้ว",
    missing: "วิชา · ไม่พบข้อมูลล่าสุด",
    empty: "Seed นี้ไม่มีรายวิชาที่นำเข้าได้",
    invalid: "Seed ไม่ถูกต้องหรือไม่รองรับ",
  } : {
    title: "Share a study plan with a seed",
    hint: "Seeds contain only course, section, and four-year plan references—never account details or passwords.",
    export: "Export seed",
    import: "Import seed",
    exportHint: `This seed contains all ${courses.length} courses in the plan.`,
    copy: "Copy seed",
    copied: "Seed copied",
    paste: "Paste a shared seed",
    placeholder: "TUCC1.…",
    importAction: "Import courses",
    imported: "Imported",
    missing: "courses · latest data unavailable",
    empty: "This seed has no courses that can be imported.",
    invalid: "This seed is invalid or unsupported.",
  };

  async function copySeed() {
    setIsCopying(true);
    setIsError(false);
    try {
      await navigator.clipboard.writeText(seed);
      setMessage(labels.copied);
      window.setTimeout(() => setMessage(""), 1800);
    } catch {
      setIsError(true);
      setMessage(language === "th" ? "คัดลอกไม่สำเร็จ กรุณาเลือกข้อความแล้วคัดลอกเอง" : "Copy failed. Select the text and copy it manually.");
    } finally {
      setIsCopying(false);
    }
  }

  async function importSeed() {
    setIsImporting(true);
    setMessage("");
    setIsError(false);
    try {
      const references = readScheduleSeed(seedInput);
      if (references.length === 0) throw new Error(labels.empty);

      const groups = Array.from(new Map(references.map((reference) => [
        `${reference.code}:${reference.academicYear}:${reference.semester}:${reference.section}`,
        reference,
      ])).values());
      const loadedEntries: Array<readonly [string, Course[]]> = [];
      for (let index = 0; index < groups.length; index += 8) {
        const batch = groups.slice(index, index + 8);
        const entries = await Promise.all(batch.map(async (reference) => {
          const key = `${reference.code}:${reference.academicYear}:${reference.semester}:${reference.section}`;
          const response = await fetch(`/api/courses?q=${encodeURIComponent(reference.code)}&year=${reference.academicYear}&semester=${reference.semester}&section=${encodeURIComponent(reference.section)}`);
          if (!response.ok) return [key, [] as Course[]] as const;
          const payload = await response.json();
          return [key, (payload.courses || []) as Course[]] as const;
        }));
        loadedEntries.push(...entries);
      }
      const loadedCourses = new Map<string, Course[]>(loadedEntries);
      const imported = references.flatMap((reference) => {
        const matches = loadedCourses.get(`${reference.code}:${reference.academicYear}:${reference.semester}:${reference.section}`) || [];
        const course = matches.find((item) => item.id === reference.id)
          || matches.find((item) => item.section === reference.section);
        return course ? [{ ...course, planYear: reference.planYear, planTerm: reference.planTerm } as PlannedCourse] : [];
      });

      if (imported.length === 0) throw new Error(labels.empty);
      onImport(imported);
      const missing = references.length - imported.length;
      setMessage(`${labels.imported} ${imported.length} ${language === "th" ? "วิชา" : "courses"}${missing ? ` · ${missing} ${labels.missing}` : ""}`);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error && error.message !== "Invalid TU Class Check seed." && error.message !== "Unsupported TU Class Check seed." && error.message !== "This seed contains invalid course data."
        ? error.message
        : labels.invalid);
    } finally {
      setIsImporting(false);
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
          <button className={styles.seedPrimary} disabled={!courses.length || isCopying} onClick={copySeed} type="button">{message && !isError ? <Check size={17} /> : <ClipboardCopy size={17} />}{message && !isError ? labels.copied : labels.copy}</button>
        </div> : <div className={styles.seedPanel}>
          <label>{labels.paste}<textarea onChange={(event) => setSeedInput(event.target.value)} placeholder={labels.placeholder} rows={5} spellCheck={false} value={seedInput} /></label>
          <button className={styles.seedPrimary} disabled={!seedInput.trim() || isImporting} onClick={importSeed} type="button">{isImporting ? <LoaderCircle className={styles.spinner} size={17} /> : <FileInput size={17} />}{labels.importAction}</button>
        </div>}

        {message && <p aria-live="polite" className={`${styles.seedMessage} ${isError ? styles.seedMessageError : ""}`}>{message}</p>}
      </section>
    </div>,
    document.body,
  );
}
