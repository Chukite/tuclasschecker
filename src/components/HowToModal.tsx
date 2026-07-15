"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, Plus, Search, Share2, X } from "lucide-react";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

type HowToModalProps = {
  isOpen: boolean;
  language: Language;
  dontShowAgain: boolean;
  onDontShowAgainChange: (value: boolean) => void;
  onClose: () => void;
};

export default function HowToModal({
  isOpen,
  language,
  dontShowAgain,
  onDontShowAgainChange,
  onClose,
}: HowToModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const labels = language === "th" ? {
    eyebrow: "เริ่มต้นใช้งาน",
    title: "ใช้ TU class check ยังไง",
    intro: "วางแผนตารางเรียนให้ลงตัวได้ในไม่กี่ขั้นตอน",
    close: "เริ่มวางแผน",
    closeLabel: "ปิดคำแนะนำการใช้งาน",
    dontShowAgain: "ไม่ต้องแสดงหน้านี้อีก",
    note: "ข้อมูลตารางจะถูกเก็บไว้ในเบราว์เซอร์นี้ และตรวจสอบกับ REG TU อีกครั้งก่อนลงทะเบียนจริง",
    steps: [
      { icon: Search, title: "ค้นหารายวิชา", description: "เลือกปีและภาคเรียน แล้วค้นด้วยรหัสวิชา ชื่อวิชา หรือรหัสกลุ่ม" },
      { icon: Plus, title: "เพิ่มกลุ่มเรียน", description: "กดเพิ่มลงตารางเพื่อเลือกกลุ่มเรียน ถ้ามีเวลาชน ลองเปลี่ยนกลุ่มได้" },
      { icon: CalendarDays, title: "จัดแผน 4 ปี", description: "เลือกชั้นปีและภาคเรียนเพื่อวางรายวิชา พร้อมดูเวลาเรียนและเวลาสอบชนกัน" },
      { icon: Share2, title: "บันทึกและแชร์", description: "ส่งออกปฏิทิน แชร์แผนด้วย Seed หรือเข้าสู่ระบบเพื่อซิงก์ข้ามอุปกรณ์" },
    ],
  } : {
    eyebrow: "START HERE",
    title: "How to use TU class check",
    intro: "Build a schedule that fits in a few simple steps.",
    close: "Start planning",
    closeLabel: "Close how-to guide",
    dontShowAgain: "Don’t show this again",
    note: "Your schedule stays in this browser. Always verify the final course details with REG TU before registering.",
    steps: [
      { icon: Search, title: "Find a course", description: "Choose the year and term, then search by course code, name, or section code." },
      { icon: Plus, title: "Add a section", description: "Add a section to your schedule. If times clash, try switching to another section." },
      { icon: CalendarDays, title: "Plan four years", description: "Choose a study year and term to place courses and see class and exam conflicts." },
      { icon: Share2, title: "Save and share", description: "Export a calendar, share with a Seed, or sign in to sync across devices." },
    ],
  };

  return createPortal(
    <div
      className={styles.howToOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-describedby="how-to-intro"
        aria-labelledby="how-to-title"
        aria-modal="true"
        className={styles.howToDialog}
        role="alertdialog"
      >
        <div className={styles.howToHeader}>
          <div className={styles.howToHeaderMark} aria-hidden="true"><span>TU</span><Check size={15} /></div>
          <div className={styles.howToHeading}>
            <small>{labels.eyebrow}</small>
            <h2 id="how-to-title">{labels.title}</h2>
            <p id="how-to-intro">{labels.intro}</p>
          </div>
          <button aria-label={labels.closeLabel} className={styles.howToClose} onClick={onClose} type="button"><X size={18} /></button>
        </div>

        <div className={styles.howToBody}>
          <div className={styles.howToSteps}>
            {labels.steps.map(({ icon: Icon, title, description }, index) => (
              <article className={styles.howToStep} key={title}>
                <div className={styles.howToStepIcon}><Icon size={18} /></div>
                <div>
                  <span className={styles.howToStepNumber}>{String(index + 1).padStart(2, "0")}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
          <p className={styles.howToNote}>{labels.note}</p>
        </div>

        <div className={styles.howToFooter}>
          <label className={styles.howToPreference}>
            <input
              checked={dontShowAgain}
              onChange={(event) => onDontShowAgainChange(event.target.checked)}
              type="checkbox"
            />
            <span>{labels.dontShowAgain}</span>
          </label>
          <button autoFocus className={styles.howToPrimary} onClick={onClose} type="button">{labels.close}<Check size={16} /></button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
