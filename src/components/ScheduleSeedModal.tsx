"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { MotionPresence, MotionTabList } from "@/components/Motion";
import { Check, ClipboardCopy, Eye, FileInput, KeyRound, Link2, X } from "lucide-react";
import {
  createScheduleSeed,
  createScheduleShareUrl,
  MAX_SEED_COURSES,
  readScheduleSeedInput,
  ScheduleSeedError,
} from "@/lib/schedule-seed";
import type { ExemptedCourse, Language, PlannedCourse } from "@/lib/types";
import styles from "./Planner.module.css";

type ScheduleSeedModalProps = {
  courses: PlannedCourse[];
  exemptedCourses?: ExemptedCourse[];
  initialMode?: "export" | "import";
  initialSeed?: string;
  inline?: boolean;
  isOpen: boolean;
  language: Language;
  onClose: () => void;
  onImport: (courses: PlannedCourse[]) => void;
  onReview?: (seed: string) => void;
};

export default function ScheduleSeedModal(props: ScheduleSeedModalProps) {
  const [session, setSession] = useState({ open: props.isOpen, id: 0 });
  if (session.open !== props.isOpen) {
    setSession({ open: props.isOpen, id: session.id + (props.isOpen ? 1 : 0) });
  }
  // Each session starts fresh while the previous overlay can finish its exit.
  return <MotionPresence>{props.isOpen && <OpenScheduleSeedModal {...props} key={session.id} />}</MotionPresence>;
}

type OpenScheduleSeedModalProps = ScheduleSeedModalProps
  & Pick<HTMLAttributes<HTMLDivElement>, "className" | "inert" | "aria-hidden">
  & { "data-motion-kind"?: "dialog" | "popover"; "data-motion-state"?: "open" | "closing" };

function OpenScheduleSeedModal({
  courses, exemptedCourses = [], initialMode = "export", initialSeed = "", inline = false, language, onClose, onReview, className, inert,
  "aria-hidden": ariaHidden, "data-motion-kind": motionKind, "data-motion-state": motionState,
}: OpenScheduleSeedModalProps) {
  const [mode, setMode] = useState<"export" | "import">(initialMode);
  const [seedInput, setSeedInput] = useState(initialSeed);
  const [activeAction, setActiveAction] = useState<"seed" | "link" | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [manualCopyValue, setManualCopyValue] = useState("");
  const dialogRef = useRef<HTMLElement>(null);
  const manualCopyRef = useRef<HTMLTextAreaElement>(null);
  const onCloseRef = useRef(onClose);
  const dialogId = useId();
  const exported = useMemo(() => {
    if (mode !== "export") return { seed: "", error: null };
    try {
      return { seed: createScheduleSeed(courses, { exemptedCourses }), error: null };
    } catch (error) {
      return { seed: "", error };
    }
  }, [courses, exemptedCourses, mode]);
  const imported = useMemo(() => {
    if (!seedInput.trim()) return null;
    try {
      return readScheduleSeedInput(seedInput);
    } catch {
      return null;
    }
  }, [seedInput]);

  const labels = language === "th" ? {
    title: "ส่งต่อแผนการเรียนด้วย Seed",
    hint: "แชร์รายวิชา กลุ่มเรียน และตำแหน่งในแผนการเรียน โดยไม่มีข้อมูลบัญชีหรือรหัสผ่าน",
    export: "แชร์แผน",
    import: "นำเข้าแผน",
    exportHint: (plannedCount: number, exemptedCount: number) => `แชร์ ${plannedCount} วิชาในแผน และ ${exemptedCount} วิชาที่ได้รับการยกเว้น`,
    seedCode: "รหัส Seed",
    copySeed: "คัดลอก Seed",
    copyLink: "คัดลอกลิงก์แชร์",
    copiedSeed: "คัดลอก Seed แล้ว",
    copiedLink: "คัดลอกลิงก์แชร์แล้ว",
    paste: "วาง Seed หรือลิงก์แชร์ที่ได้รับ",
    placeholder: "TUCC... / https://.../import#...",
    importAction: "ตรวจสอบก่อนนำเข้า",
    previewHint: "ตรวจสอบข้อมูลรายวิชาล่าสุด เวลาเรียน และวิชาชนกันก่อนยืนยันการนำเข้า",
    ready: (count: number) => `อ่าน Seed ได้แล้ว · ${count} วิชา`,
    empty: "Seed นี้ไม่มีรายวิชาที่นำเข้าได้",
    emptyPlan: "เพิ่มวิชาในแผนหรือวิชาที่ได้รับการยกเว้นเพื่อเริ่มแชร์",
    invalid: "อ่าน Seed ไม่ได้ กรุณาวางรหัสหรือลิงก์แชร์ให้ครบ",
    unsupported: "Seed เวอร์ชันนี้ยังไม่รองรับ กรุณาขอ Seed สำหรับแอปเวอร์ชันเก่าจากผู้แชร์",
    tooLarge: "Seed มีขนาดใหญ่เกินไป กรุณาแบ่งแผนก่อนแชร์",
    tooManyCourses: `แชร์ได้สูงสุด ${MAX_SEED_COURSES} วิชาต่อ Seed กรุณาลดจำนวนวิชาก่อนแชร์`,
    copyFailed: "คัดลอกอัตโนมัติไม่ได้ เลือกข้อความด้านล่างเพื่อคัดลอกเอง",
    copyManually: "ข้อความสำหรับคัดลอก",
    close: "ปิด",
  } : {
    title: "Share your study plan",
    hint: "Share courses, sections, and study-plan positions without account details or passwords.",
    export: "Share plan",
    import: "Import plan",
    exportHint: (plannedCount: number, exemptedCount: number) => `Share ${plannedCount} planned courses and ${exemptedCount} exempted courses.`,
    seedCode: "Seed code",
    copySeed: "Copy Seed",
    copyLink: "Copy Share Link",
    copiedSeed: "Seed copied",
    copiedLink: "Share link copied",
    paste: "Paste a seed or share link",
    placeholder: "TUCC... / https://.../import#...",
    importAction: "Review before importing",
    previewHint: "Review current course data, schedule changes, and conflicts before confirming the import.",
    ready: (count: number) => `Seed ready · ${count} ${count === 1 ? "course" : "courses"}`,
    empty: "This seed has no courses to import.",
    emptyPlan: "Add planned or exempted courses to start sharing.",
    invalid: "Could not read this seed. Paste the complete code or share link.",
    unsupported: "This seed version is not supported. Ask the sender to export for older app versions.",
    tooLarge: "This seed is too large. Share a smaller plan.",
    tooManyCourses: `A seed can contain up to ${MAX_SEED_COURSES} courses. Reduce the plan before sharing.`,
    copyFailed: "Automatic copying is unavailable. Select the text below and copy it manually.",
    copyManually: "Text to copy",
    close: "Close",
  };

  function errorMessage(error: unknown) {
    if (!(error instanceof ScheduleSeedError)) return labels.invalid;
    if (error.code === "unsupported") return labels.unsupported;
    if (error.code === "too-large") return labels.tooLarge;
    if (error.code === "too-many-courses") return labels.tooManyCourses;
    return labels.invalid;
  }

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (inert || inline) return;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    const initialFocus = dialog?.querySelector<HTMLElement>(initialMode === "import" ? "textarea" : '[role="tab"][aria-selected="true"]');
    (initialFocus ?? dialog)?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("*"))
        .filter((element) => element.tabIndex >= 0 && !element.hasAttribute("disabled"));
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, [initialMode, inert, inline]);

  useEffect(() => {
    if (!message || isError) return;
    const timer = window.setTimeout(() => setMessage(""), 2500);
    return () => window.clearTimeout(timer);
  }, [isError, message]);

  useEffect(() => {
    if (!manualCopyValue) return;
    manualCopyRef.current?.focus();
    manualCopyRef.current?.select();
  }, [manualCopyValue]);

  function changeMode(nextMode: "export" | "import") {
    setMode(nextMode);
    setMessage("");
    setIsError(false);
    setManualCopyValue("");
  }

  async function copyValue(value: string, action: "seed" | "link", successMessage: string) {
    setActiveAction(action);
    setIsError(false);
    setMessage("");
    setManualCopyValue("");
    try {
      await navigator.clipboard.writeText(value);
      setMessage(successMessage);
    } catch {
      setIsError(true);
      setMessage(labels.copyFailed);
      setManualCopyValue(value);
    } finally {
      setActiveAction(null);
    }
  }

  function reviewSeed() {
    setMessage("");
    setIsError(false);
    try {
      const { seed, references, exemptedReferences = [] } = readScheduleSeedInput(seedInput);
      if (references.length + exemptedReferences.length === 0) {
        setIsError(true);
        setMessage(labels.empty);
        return;
      }
      if (onReview) onReview(seed);
      else window.location.assign(createScheduleShareUrl(window.location.origin, seed));
    } catch (error) {
      setIsError(true);
      setMessage(errorMessage(error));
    }
  }

  if (typeof document === "undefined" && !inline) return null;
  const totalShareCount = courses.length + exemptedCourses.length;
  const cannotShare = totalShareCount === 0 || !exported.seed || activeAction !== null;

  const content = (
    <div aria-hidden={ariaHidden} className={[inline ? styles.seedInline : styles.seedOverlay, className].filter(Boolean).join(" ")} data-motion-kind={motionKind} data-motion-state={motionState} inert={inert} onMouseDown={(event) => { if (!inline && event.target === event.currentTarget) onClose(); }}>
      <section aria-describedby={`${dialogId}-hint`} aria-labelledby={`${dialogId}-title`} aria-modal={inline ? undefined : true} className={styles.seedDialog} ref={dialogRef} role={inline ? "region" : "dialog"} tabIndex={-1}>
        {!inline && <button aria-label={labels.close} className={styles.seedClose} onClick={onClose} type="button"><X size={18} /></button>}
        <div className={styles.seedHeading}><span><KeyRound size={23} /></span><div><h2 id={`${dialogId}-title`}>{labels.title}</h2><p id={`${dialogId}-hint`}>{labels.hint}</p></div></div>
        <MotionTabList aria-label={labels.title} className={styles.seedTabs} indicatorClassName={styles.seedTabIndicator} value={mode} onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const nextMode = event.key === "Home" ? "export" : event.key === "End" ? "import" : mode === "export" ? "import" : "export";
          changeMode(nextMode);
          document.getElementById(`${dialogId}-${nextMode}-tab`)?.focus();
        }} role="tablist">
          <button aria-controls={`${dialogId}-export-panel`} aria-selected={mode === "export"} className={mode === "export" ? styles.seedTabActive : ""} id={`${dialogId}-export-tab`} onClick={() => changeMode("export")} role="tab" tabIndex={mode === "export" ? 0 : -1} type="button"><ClipboardCopy size={15} />{labels.export}</button>
          <button aria-controls={`${dialogId}-import-panel`} aria-selected={mode === "import"} className={mode === "import" ? styles.seedTabActive : ""} id={`${dialogId}-import-tab`} onClick={() => changeMode("import")} role="tab" tabIndex={mode === "import" ? 0 : -1} type="button"><FileInput size={15} />{labels.import}</button>
        </MotionTabList>

        {mode === "export" ? <div aria-labelledby={`${dialogId}-export-tab`} className={styles.seedPanel} id={`${dialogId}-export-panel`} role="tabpanel">
          <p>{totalShareCount ? labels.exportHint(courses.length, exemptedCourses.length) : labels.emptyPlan}</p>
          {exported.error ? <p className={`${styles.seedMessage} ${styles.seedMessageError}`} role="alert">{errorMessage(exported.error)}</p> : totalShareCount > 0 && <label>{labels.seedCode}<textarea autoCapitalize="off" onFocus={(event) => event.target.select()} readOnly rows={3} spellCheck={false} value={exported.seed} /></label>}
          <div className={styles.seedActionGrid}>
            <button className={styles.seedPrimary} disabled={cannotShare} onClick={() => copyValue(createScheduleShareUrl(window.location.origin, exported.seed), "link", labels.copiedLink)} type="button"><Link2 size={17} />{labels.copyLink}</button>
            <button className={styles.seedSecondary} disabled={cannotShare} onClick={() => copyValue(exported.seed, "seed", labels.copiedSeed)} type="button"><ClipboardCopy size={17} />{labels.copySeed}</button>
          </div>
        </div> : <form aria-labelledby={`${dialogId}-import-tab`} className={styles.seedPanel} id={`${dialogId}-import-panel`} onSubmit={(event) => { event.preventDefault(); reviewSeed(); }} role="tabpanel">
          <label>{labels.paste}<textarea aria-describedby={`${dialogId}-preview-hint`} aria-invalid={isError || undefined} autoCapitalize="off" autoComplete="off" onChange={(event) => { setSeedInput(event.target.value); setMessage(""); setIsError(false); }} placeholder={labels.placeholder} rows={5} spellCheck={false} value={seedInput} /></label>
          {imported && imported.references.length + (imported.exemptedReferences?.length ?? 0) > 0 && <p className={styles.seedReady} role="status"><Check size={16} />{labels.ready(imported.references.length + (imported.exemptedReferences?.length ?? 0))}</p>}
          <p className={styles.seedPreviewHint} id={`${dialogId}-preview-hint`}><Eye size={15} />{labels.previewHint}</p>
          <button className={styles.seedPrimary} disabled={!seedInput.trim()} type="submit"><FileInput size={16} />{labels.importAction}</button>
        </form>}

        {message && <p aria-live="polite" className={`${styles.seedMessage} ${isError ? styles.seedMessageError : ""}`} role={isError ? "alert" : "status"}>{message}</p>}
        {manualCopyValue && <div className={styles.seedPanel}><label>{labels.copyManually}<textarea onFocus={(event) => event.target.select()} readOnly ref={manualCopyRef} rows={3} spellCheck={false} value={manualCopyValue} /></label></div>}
      </section>
    </div>
  );
  return inline ? content : createPortal(content, document.body);
}
