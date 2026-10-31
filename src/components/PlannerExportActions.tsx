"use client";
import Link from "next/link";
import { CalendarDays, Download, GraduationCap, Printer } from "lucide-react";
import { plannerCopy } from "@/lib/planner-copy";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

export default function PlannerExportActions({ language, disabled, showStudyReport = false, onExportImage, onExportPdf, onExportCalendar }: {
  language: Language; disabled: boolean; showStudyReport?: boolean;
  onExportImage: () => void; onExportPdf: () => void; onExportCalendar: () => void;
}) { const t = plannerCopy[language]; return (                <div className={styles.scheduleActionMain}>
                  {showStudyReport && <Link className={styles.studyProgressLink} href="/study-report"><GraduationCap aria-hidden="true" size={16} />{t.studyProgress}</Link>}
                  <button disabled={disabled} onClick={onExportImage} type="button"><Download size={16} />{t.exportImage}</button>
                  <button disabled={disabled} onClick={onExportPdf} type="button"><Printer size={16} />{t.exportPdf}</button>
                  <button disabled={disabled} onClick={onExportCalendar} type="button"><CalendarDays size={16} />{t.exportCalendar}</button>
                </div>); }
