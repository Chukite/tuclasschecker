"use client";

import { AlertTriangle, CalendarDays, Check } from "lucide-react";
import { AnimatedNumber, SlidingTabs } from "./Motion";
import { plannerCopy } from "@/lib/planner-copy";
import type { Language } from "@/lib/types";
import styles from "./Planner.module.css";

export function PlannerPlanControls({ language, activePlanYear, activePlanTerm, planYears = [], setActivePlanYear, selectPlanTerm }: {
  language: Language; activePlanYear: number; activePlanTerm: 1 | 2 | 3; planYears?: number[];
  setActivePlanYear: (year: number) => void; selectPlanTerm: (term: 1 | 2 | 3) => void;
}) { const t = plannerCopy[language]; return (            <div className={styles.planControls}>
              <SlidingTabs value={activePlanYear} onChange={setActivePlanYear} label={t.studyYear} className={styles.yearTabs} activeClassName={styles.activePlanTab} indicatorClassName={styles.yearTabIndicator} options={Array.from({ length: Math.max(4, activePlanYear, ...planYears) }, (_, index) => index + 1).map((planYear) => ({ value: planYear, label: <><small>{t.studyYear}</small><strong>{planYear}</strong></> }))} />
              <SlidingTabs value={activePlanTerm} onChange={selectPlanTerm} label={t.semester} className={styles.termTabs} activeClassName={styles.activeTermTab} indicatorClassName={styles.termTabIndicator} options={([1, 2, 3] as const).map((planTerm) => ({ value: planTerm, label: planTerm === 3 ? t.summer : `${t.termShort} ${planTerm}` }))} />
            </div>); }

export function PlannerCredits({ language, termCredits, yearCredits, allCredits }: {
  language: Language; termCredits: number; yearCredits: number; allCredits: number;
}) { const t = plannerCopy[language]; return (<div className={styles.creditSummary}>
              <div><span>{t.termCredits}</span><strong><AnimatedNumber value={termCredits} /></strong><small>{t.credit}</small></div>
              <div><span>{t.yearCredits}</span><strong><AnimatedNumber value={yearCredits} /></strong><small>{t.credit}</small></div>
              <div><span>{t.allCredits}</span><strong><AnimatedNumber value={allCredits} /></strong><small>{t.credit}</small></div>
            </div>); }

export function PlannerStatus({ language, conflictCount, courseCount }: {
  language: Language; conflictCount: number; courseCount: number;
}) { const t = plannerCopy[language]; return (            <div aria-live="polite" className={`${styles.statusCard} ${conflictCount ? styles.statusConflict : ""}`} role={conflictCount ? "alert" : undefined}>
              <span className={styles.statusIcon}>{conflictCount ? <AlertTriangle size={22} /> : <Check size={22} />}</span>
              <div><strong>{conflictCount ? `${t.conflict} · ${conflictCount}` : t.ready}</strong><span>{conflictCount ? t.conflictHint : t.readyHint}</span></div>
              <span className={styles.statusCount}><AnimatedNumber value={conflictCount || courseCount} /></span>
            </div>); }

export function PlannerEmptySchedule({ language }: { language: Language }) {
  const t = plannerCopy[language]; return (<div className={styles.emptySchedule}>
              <div className={styles.emptyCalendar}><CalendarDays size={34} /><span>+</span></div><strong>{t.emptyTitle}</strong><p>{t.emptyHint}</p>
            </div>);
}
