"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, ExternalLink } from "lucide-react";
import { normalizeCourseCode } from "@/lib/course-code";
import type { PlannedCourseProgress, RequirementGroupProgress } from "@/lib/curriculum";
import type { Language } from "@/lib/types";
import styles from "./CurriculumChecklist.module.css";

const copy = {
  th: {
    title: "เช็กหน่วยกิตทีละหมวด",
    hint: "อ่านเหมือนใบกระจายโครงสร้าง กดชื่อหมวดเพื่อดูรายวิชาที่นับอยู่ในหมวดนั้น",
    group: "หมวดวิชา",
    required: "ต้องเรียน",
    completed: "เรียนจบ",
    current: "กำลังเรียน",
    planned: "อยู่ในแผน",
    remaining: "ต้องเติมในแผน",
    credits: "หน่วยกิต",
    courses: "วิชา",
    subtotal: "รวมหมวดย่อย",
    choices: "เลือกจากรายวิชาในกลุ่ม ไม่ต้องเรียนทุกวิชา",
    unknown: "เอกสารยังไม่ยืนยันเกณฑ์",
    empty: "ยังไม่มีวิชาที่นับในหมวดนี้",
    absent: "รหัสวิชาที่ยังไม่อยู่ในแผน",
    options: "รหัสวิชาที่เลือกได้",
    covered: "แผนครบ",
    finished: "เรียนครบแล้ว",
    reviewRequired: "เช็กวิชาบังคับด้วย",
    find: "ดูวิชาที่ต้องเพิ่มในแผน",
    source: "เปิดเอกสารหลักสูตร",
    note: "ทุกยอดเป็นหน่วยกิต เว้นแต่ระบุเป็นวิชา • แถว “รวมหมวดย่อย” รวมแถวด้านล่างแล้ว • แผนครบยังไม่หมายถึงเรียนจบ • — = เอกสารยังไม่ยืนยันเกณฑ์",
    unavailable: "ยังไม่มีโครงสร้างรายหมวดที่ยืนยันได้ เปิดเอกสารหลักสูตรเพื่อตรวจเกณฑ์ของคุณ",
  },
  en: {
    title: "Check credits by curriculum group",
    hint: "Read this like your degree worksheet. Open a group to see the courses counted toward it.",
    group: "Course group",
    required: "Required",
    completed: "Completed",
    current: "In progress",
    planned: "Planned",
    remaining: "Still to plan",
    credits: "credits",
    courses: "courses",
    subtotal: "Includes subgroups",
    choices: "Choose from this pool; you do not need every course.",
    unknown: "Target not verified in source",
    empty: "No courses counted in this group yet",
    absent: "Course codes not yet in your plan",
    options: "Available course codes",
    covered: "Plan covers target",
    finished: "Completed",
    reviewRequired: "Review required courses",
    find: "See courses still to plan",
    source: "Open curriculum source",
    note: "Values are credits unless labelled as courses. Parent rows include their subgroups. A complete plan does not mean the courses are completed. — means the target is not verified.",
    unavailable: "A verified group structure is not available yet. Check your requirements in the curriculum source.",
  },
};

function flattenGroups(groups: RequirementGroupProgress[], depth = 0): { group: RequirementGroupProgress; depth: number }[] {
  return groups.filter((group) => group.id !== "unmapped-courses").sort((left, right) => {
    const leftNumber = left.nameTh.match(/^\d+(?:\.\d+)*/)?.[0];
    const rightNumber = right.nameTh.match(/^\d+(?:\.\d+)*/)?.[0];
    if (leftNumber && rightNumber) return leftNumber.localeCompare(rightNumber, "en", { numeric: true });
    return leftNumber ? -1 : rightNumber ? 1 : 0;
  }).flatMap((group) => [
    { group, depth },
    ...flattenGroups(group.childGroups, depth + 1),
  ]);
}

function countedCourses(group: RequirementGroupProgress): PlannedCourseProgress[] {
  const acceptedCodes = new Set(group.matchedCourseCodes.map(normalizeCourseCode));
  const records = [...group.courses, ...group.childGroups.flatMap(countedCourses)];
  return [...new Map(records.filter((record) => acceptedCodes.has(normalizeCourseCode(record.code))).map((record) => [normalizeCourseCode(record.code), record])).values()];
}

type Props = {
  groups: RequirementGroupProgress[];
  language: Language;
  renderCourse: (record: PlannedCourseProgress) => ReactNode;
  onFindCourses: () => void;
  sourceHref: string | null;
};

export default function CurriculumChecklist({ groups, language, renderCourse, onFindCourses, sourceHref }: Props) {
  const labels = copy[language];
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const rows = flattenGroups(groups);

  return (
    <section className={styles.checklist} aria-labelledby="curriculum-checklist-title">
      <header className={styles.heading}>
        <div>
          <h2 id="curriculum-checklist-title">{labels.title}</h2>
          <p>{labels.hint}</p>
        </div>
        {sourceHref && <a href={sourceHref} rel="noreferrer" target="_blank">{labels.source}<ExternalLink aria-hidden="true" size={15} /></a>}
      </header>
      {rows.length ? (
        <>
          <div className={styles.tableViewport}>
            <table className={styles.table}>
              <caption className={styles.srOnly}>{labels.title} — {labels.credits}</caption>
              <thead>
                <tr>
                  <th scope="col">{labels.group}</th>
                  <th scope="col">{labels.required}</th>
                  <th scope="col" className={styles.completed}>{labels.completed}</th>
                  <th scope="col" className={styles.current}>{labels.current}</th>
                  <th scope="col" className={styles.planned}>{labels.planned}</th>
                  <th scope="col">{labels.remaining}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ group, depth }) => {
                  const name = language === "th" ? group.nameTh : group.nameEn;
                  const isExpanded = expanded.has(group.id);
                  const hasCreditTarget = group.requiredCredits !== undefined;
                  const courseTarget = group.requiredCourses ?? (!group.isSelectablePool ? group.courseCodes?.length : undefined);
                  const target = hasCreditTarget ? group.requiredCredits : courseTarget;
                  const courses = countedCourses(group);
                  const countByStatus = (status: PlannedCourseProgress["status"]) => courses.filter((record) => record.status === status).length;
                  const usesCourseTarget = !hasCreditTarget && courseTarget !== undefined;
                  const completed = usesCourseTarget ? countByStatus("completed") : group.completedCredits;
                  const current = usesCourseTarget ? countByStatus("in-progress") : group.inProgressCredits;
                  const planned = usesCourseTarget ? countByStatus("planned") : group.plannedCredits;
                  const remaining = target === undefined ? null : Math.max(target - completed - current - planned, 0);
                  const plannedCodes = new Set(group.matchedCourseCodes.map(normalizeCourseCode));
                  const missingCodes = [...new Set((group.courseCodes ?? []).map(normalizeCourseCode))].filter((code) => !plannedCodes.has(code));
                  const detailsId = `checklist-group-${group.id}`;
                  return (
                    <Fragment key={group.id}>
                      <tr className={depth === 0 ? styles.parentRow : styles.childRow}>
                        <th scope="row">
                          <button
                            aria-controls={detailsId}
                            aria-expanded={isExpanded}
                            onClick={() => setExpanded((previous) => {
                              const next = new Set(previous);
                              if (next.has(group.id)) next.delete(group.id);
                              else next.add(group.id);
                              return next;
                            })}
                            style={{ paddingInlineStart: `${16 + depth * 20}px` }}
                            type="button"
                          >
                            <ChevronDown aria-hidden="true" size={16} />
                            <span><strong>{name}</strong>{group.childGroups.length > 0 && <small>{labels.subtotal}</small>}</span>
                          </button>
                        </th>
                        <td data-label={labels.required}>{target ?? "—"}{usesCourseTarget && <small>{labels.courses}</small>}</td>
                        <td data-label={labels.completed} className={styles.completed}>{completed}</td>
                        <td data-label={labels.current} className={styles.current}>{current}</td>
                        <td data-label={labels.planned} className={styles.planned}>{planned}</td>
                        <td data-label={labels.remaining}>{remaining === null ? "—" : remaining === 0 && group.status !== "missing" ? <span className={styles.covered}><CheckCircle2 aria-hidden="true" size={14} /><span>{group.status === "completed" ? labels.finished : labels.covered}</span></span> : <>{remaining}{remaining === 0 && <small>{labels.reviewRequired}</small>}</>}</td>
                      </tr>
                      <tr hidden={!isExpanded} id={detailsId} className={styles.detailsRow}>
                        {isExpanded && <td colSpan={6}>
                          <div className={styles.groupDetails}>
                            {group.targetUnconfirmed && <p>{labels.unknown}</p>}
                            {group.isSelectablePool && <p>{labels.choices}</p>}
                            {courses.length > 0 ? <ul className={styles.courseList}>{courses.map((record) => renderCourse(record))}</ul> : <p>{labels.empty}</p>}
                            {missingCodes.length > 0 && <div className={styles.missingCourses}>
                              <strong>{group.isSelectablePool ? labels.options : labels.absent}</strong>
                              <ul>{missingCodes.map((code) => <li key={code}><Link href={`/?course=${encodeURIComponent(code)}&intent=find`}>{code}<ExternalLink aria-hidden="true" size={12} /></Link></li>)}</ul>
                            </div>}
                            <button className={styles.findButton} onClick={onFindCourses} type="button">{labels.find}</button>
                          </div>
                        </td>}
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.tableNote}>{labels.note}</p>
        </>
      ) : <p className={styles.empty}>{labels.unavailable}</p>}
    </section>
  );
}
