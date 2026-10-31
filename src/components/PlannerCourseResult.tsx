"use client";

import type { CSSProperties } from "react";
import { memo } from "react";
import { BookOpen, Check, Clock3, GraduationCap, MapPin, Plus, X } from "lucide-react";
import { plannerCopy } from "@/lib/planner-copy";
import type { Course, Language } from "@/lib/types";
import styles from "./Planner.module.css";

function sectionProgramLabel(course: Pick<Course, "levelName">, language: Language) {
  const level = course.levelName?.toLowerCase() || "";
  if (level.includes("siit")) return "SIIT";
  if (level.includes("พิเศษ") || level.includes("special")) return language === "th" ? "โครงการพิเศษ" : "Special";
  if (level.includes("ปกติ") || level.includes("regular")) return language === "th" ? "โครงการปกติ" : "Regular";
  return "";
}


/** The search result used by both the planner and the interactive guide. */
function PlannerCourseResult({ course, language, isSelected = false, hasSelectedCode = false, isExempted = false, resultIndex = 0, showExemptionAction = true, onAdd, onExempt }: {
  course: Course; language: Language; isSelected?: boolean; hasSelectedCode?: boolean; isExempted?: boolean; resultIndex?: number;
  showExemptionAction?: boolean;
  onAdd: (course: Course) => void; onExempt: (course: Course) => void;
}) {
  const t = plannerCopy[language];
  return (<article className={`${styles.courseResult} ${isSelected ? styles.resultSelected : ""}`} key={course.id} style={{ "--item-delay": `${Math.min(resultIndex, 5) * 40}ms` } as CSSProperties}>
                  <div className={styles.courseTop}><div><strong>{course.code}</strong><span>{t.section} {course.section}{sectionProgramLabel(course, language) ? ` · ${sectionProgramLabel(course, language)}` : ""}</span></div></div>
                  <h4>{language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh}</h4>
                  {course.revisionCode && <p className={styles.courseCurriculum}><strong>{t.revision}</strong>{course.revisionCode}{course.versionYear ? ` · ${course.versionYear}` : ""}</p>}
                  <div className={styles.courseMeta}>{course.studyTime ? <span><Clock3 size={14} />{course.studyTime.replace(/\n/g, " · ")}</span> : <span><Clock3 size={14} />—</span>}<span><GraduationCap size={14} />{course.credits} {t.credit}</span></div>
                  <div className={styles.courseFacts}>
                    {course.campus && <span><MapPin size={13} />{course.campus}</span>}
                    {course.levelName && <span><GraduationCap size={13} />{course.levelName}</span>}
                    {course.instructor && <span><BookOpen size={13} />{course.instructor.replace(/\n/g, " · ")}</span>}
                  </div>
                  {(course.courseDetails || course.note || course.program || course.classSetDescription || course.quotaFlag || course.reserve) && <details className={styles.courseDetails}>
                    <summary>{t.moreInfo}</summary>
                    <div>
                      {course.courseDetails && <p><strong>{t.courseDetailsLabel}</strong>{course.courseDetails}</p>}
                      {course.note && <p><strong>{t.noteLabel}</strong>{course.note}</p>}
                      {course.levelName && <p><strong>{t.level}</strong>{course.levelName}</p>}
                      {course.program && <p><strong>{t.programLabel}</strong>{course.program}</p>}
                      {(course.classSetDescription || course.classSet) && <p><strong>{t.classSetLabel}</strong>{course.classSetDescription || course.classSet}</p>}
                      {course.quotaFlag && (
                        <p style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <strong>{t.quotaLabel}</strong>
                          {course.quotaFlag.trim().toUpperCase() === "Y" ? (
                            <span style={{ display: "inline-flex", alignItems: "center", color: "var(--success)" }} aria-label="Yes">
                              <Check size={14} strokeWidth={3} />
                            </span>
                          ) : (
                            <span aria-label="No quota" className={styles.quotaIncorrect}><X size={13} strokeWidth={3} /></span>
                          )}
                        </p>
                      )}
                      {!!course.reserve && <p><strong>{t.reserveLabel}</strong>{course.reserve}</p>}
                    </div>
                  </details>}
                  <div className={styles.courseResultActions}>
                    <button type="button" onClick={() => onAdd(course)}>{isSelected ? <Check size={16} /> : <Plus size={16} />}{isSelected ? t.selected : hasSelectedCode ? t.changeSection : t.add}</button>
                    {showExemptionAction && <button aria-pressed={isExempted} className={styles.exemptCourseButton} disabled={isExempted} onClick={() => onExempt(course)} type="button">
                      {isExempted ? <Check size={15} /> : <GraduationCap size={15} />}{isExempted ? t.alreadyExempted : t.markExempted}
                    </button>}
                  </div>
                </article>);
}

export default memo(PlannerCourseResult);
