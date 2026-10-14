"use client";

import { AnimatedNumber } from "./Motion";
import type { GraduationProgress } from "@/lib/curriculum";
import type { Language } from "@/lib/types";
import styles from "./GraduationReport.module.css";

export type CreditSummary = Pick<GraduationProgress,
  "totalCredits" | "completedCredits" | "inProgressCredits" | "plannedCredits" | "remainingCredits" | "completionPercentage"
>;

const copy = {
  th: {
    required: "หน่วยกิตที่หลักสูตรกำหนด", completed: "เรียนจบแล้ว", inProgress: "กำลังเรียน",
    planned: "วางแผนไว้", remaining: "ต้องเติมในแผน", credits: "หน่วยกิต", unavailable: "ยังไม่พบข้อมูลยืนยัน",
    hint: "นับเฉพาะวิชาที่จัดหมวดแล้ว • “ต้องเติมในแผน” หักวิชาที่กำลังเรียนและอยู่ในแผนแล้ว",
  },
  en: {
    required: "Degree credits required", completed: "Completed", inProgress: "In progress",
    planned: "Future plan", remaining: "Still to plan", credits: "credits", unavailable: "Not verified yet",
    hint: "Only assigned courses count. “Still to plan” already subtracts in-progress and planned courses.",
  },
};

export default function GraduationCreditSummary({ progress, language, animated = false }: {
  progress: CreditSummary; language: Language; animated?: boolean;
}) {
  const labels = copy[language];
  const metrics = [
    [labels.completed, progress.completedCredits],
    [labels.inProgress, progress.inProgressCredits],
    [labels.planned, progress.plannedCredits],
    [labels.remaining, progress.remainingCredits],
  ] as const;

  return (
    <>
      <div className={styles.degreeProgressHeading}>
        <span>{labels.required} <strong>{progress.totalCredits ?? "—"}</strong> {labels.credits}</span>
        <span>{labels.completed} <strong>{progress.completionPercentage === null ? "—" : `${progress.completionPercentage}%`}</strong></span>
      </div>
      <div className={styles.progressTrack}>
        <div className={styles.graduationBar} role="img" aria-label={`${labels.completed}: ${progress.completedCredits}, ${labels.inProgress}: ${progress.inProgressCredits}, ${labels.planned}: ${progress.plannedCredits} ${labels.credits}`}>
          {([
            [labels.completed, progress.completedCredits, styles.graduationBarCompleted],
            [labels.inProgress, progress.inProgressCredits, styles.graduationBarInProgress],
            [labels.planned, progress.plannedCredits, styles.graduationBarPlanned],
          ] as const).map(([label, value, className]) => (
            <div aria-label={`${label} ${value} ${labels.credits}`} className={className} key={label} style={{ width: progress.totalCredits ? `${Math.min(value / progress.totalCredits * 100, 100)}%` : "0%" }} />
          ))}
        </div>
      </div>
      <div className={styles.graduationMetrics}>
        {metrics.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value === null ? "—" : animated ? <AnimatedNumber value={value} /> : value}</strong>
            <small>{value === null ? labels.unavailable : labels.credits}</small>
          </div>
        ))}
      </div>
      <p className={styles.creditHint}>{labels.hint}</p>
    </>
  );
}
