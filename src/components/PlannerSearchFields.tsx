"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { LoaderCircle, Search } from "lucide-react";
import CustomSelect from "./CustomSelect";
import { plannerCopy } from "@/lib/planner-copy";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

export default function PlannerSearchFields({ language, year, semester, onYearChange, onSemesterChange, inputProps, children }: {
  language: Language; year: number; semester: 1 | 2 | 3;
  onYearChange: (year: number) => void; onSemesterChange: (semester: 1 | 2 | 3) => void;
  inputProps: InputHTMLAttributes<HTMLInputElement>; children?: ReactNode;
}) {
  const t = plannerCopy[language];
  return <>
    <div className={styles.termFields}>
      <label>{t.year}<CustomSelect value={year} onChange={onYearChange} options={[2569, 2568, 2567].map((value) => ({ value, label: String(value) }))} triggerClassName={styles.customSelectLargeTrigger} /></label>
      <label>{t.semester}<CustomSelect<1 | 2 | 3> aria-label={t.semester} value={semester} onChange={onSemesterChange} options={[{ value: 1, label: "1" }, { value: 2, label: "2" }, { value: 3, label: t.summer }]} triggerClassName={styles.customSelectLargeTrigger} /></label>
    </div>
    <label className={styles.searchLabel}>{t.courseCode}
      <div className={styles.searchControl}>
        <span className={styles.searchInputWrap}><Search size={18} /><input placeholder={language === "th" ? "เช่น EL105, English หรือ 910003" : "EL105, English, or 910003"} autoComplete="off" {...inputProps} /></span>
        {children}
      </div>
    </label>
  </>;
}

export function PlannerSearchButton({ language, searching = false, disabled = false }: { language: Language; searching?: boolean; disabled?: boolean }) {
  const t = plannerCopy[language];
  return <button className={styles.searchButton} disabled={disabled || searching} type="submit">{searching ? <LoaderCircle className={styles.spinner} size={18} /> : <Search size={18} />}{searching ? t.searching : t.search}</button>;
}
