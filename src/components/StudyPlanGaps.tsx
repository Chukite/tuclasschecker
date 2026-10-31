"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpenCheck, CheckCircle2, ChevronDown, CircleDashed, ListChecks, Search, Settings2, X } from "lucide-react";
import { normalizeCourseCode, parseCurriculumOptionPoolTarget, type CurriculumCourse, type CurriculumCourseList, type GraduationProgress, type RequirementGroupProgress } from "@/lib/curriculum-progress";
import type { Language } from "@/lib/types";
import styles from "./GraduationReport.module.css";

const copy = {
  th: {
    title: "แผนการเรียนยังขาดอะไรบ้าง",
    hint: "ดูสิ่งที่ยังต้องเติมในแผน โดยนับวิชาที่เรียนจบ กำลังเรียน และวางแผนไว้แล้ว",
    required: "วิชาบังคับที่ต้องตรวจสอบ",
    choices: "กลุ่มที่ต้องเลือกวิชาเพิ่ม",
    credits: "หน่วยกิตที่ต้องเติมในหมวด",
    courseUnit: "วิชา",
    creditUnit: "หน่วยกิต",
    choose: "เลือกเพิ่ม",
    from: "จากรายวิชาต่อไปนี้ ไม่จำเป็นต้องเรียนทุกวิชา",
    planner: "ไปเพิ่มวิชาในแผน",
    covered: "วิชาบังคับที่ตรวจสอบได้อยู่ในแผนครบแล้ว",
    coveredHint: "ตรวจสถานะรายวิชาและหน่วยกิตแต่ละหมวดต่อด้านล่าง การอยู่ในแผนยังไม่ถือว่าเรียนจบ",
    limited: "หลักสูตรนี้ยังไม่มีรายการวิชาบังคับที่ยืนยันได้ครบถ้วน ตรวจรายละเอียดจากแหล่งข้อมูลหลักสูตรก่อนวางแผน",
    creditHint: "เติมหน่วยกิตด้วยวิชาที่เข้าเกณฑ์ของแต่ละหมวด ยอดเหล่านี้อาจซ้อนกับวิชาบังคับด้านบน จึงไม่ควรบวกยอดเข้าด้วยกัน",
    creditOptions: "เลือกวิชาให้ครบหน่วยกิตที่ยังขาด ไม่จำเป็นต้องเรียนทุกวิชาในรายการ",
    creditOpenOptions: "รายการนี้เป็นวิชาในเอกสารสำหรับพิจารณา หมวดนี้อาจใช้วิชาอื่นได้ด้วย ตรวจเกณฑ์จากแหล่งข้อมูลหลักสูตรก่อนเลือกวิชา",
    creditNoOptions: "ยังไม่มีรหัสวิชาที่แสดงเพิ่มได้ ตรวจเกณฑ์ของหมวดจากแหล่งข้อมูลหลักสูตรและค้นหาวิชาในตัวจัดตาราง",
    creditSearch: "ค้นหาในกลุ่มนี้",
    creditSearchPlaceholder: "รหัสหรือชื่อวิชา",
    creditClearSearch: "ล้างคำค้นหา",
    creditNoMatches: "ไม่พบวิชาในกลุ่มนี้ ลองใช้รหัสหรือชื่อวิชาอื่น",
    creditResultCount: (matching: number, total: number) => matching === total ? `${total} วิชาในกลุ่มนี้` : `พบ ${matching} จาก ${total} วิชา`,
    creditPage: (current: number, total: number) => `หน้า ${current} จาก ${total}`,
    creditPrevious: "ก่อนหน้า",
    creditNext: "ถัดไป",
    review: "ตรวจวิชาที่ยังไม่จัดหมวดในรายการด้านล่างก่อนเพิ่มวิชาใหม่ เพราะอาจนับเข้าหมวดที่ยังขาดได้",
    sourceTitle: "รายวิชาที่พบในเอกสารหลักสูตร",
    sourceHint: "เปรียบเทียบรหัสวิชากับแผนของคุณ ส่วนนี้แสดงวิชาที่มีประเภทจากเอกสารหลักสูตร วิชาที่ไม่มีรหัสอาจต้องตรวจสอบด้วยตนเอง",
    sourceRequired: "วิชาที่หลักสูตรระบุว่าบังคับ",
    sourceMapped: "กลุ่มวิชาเลือกตามคณะและหลักสูตร",
    sourcePoolUnknown: "เอกสารไม่ได้ระบุจำนวนหน่วยกิตหรือจำนวนวิชาที่ต้องเลือกอย่างชัดเจน",
    sourcePoolOptional: "รายวิชาด้านล่างเป็นตัวเลือก ไม่จำเป็นต้องเรียนทั้งหมด ให้เลือกเท่าที่เกณฑ์ของกลุ่มกำหนด",
    sourcePoolCredits: (count: number) => `เป้าหมาย ${count} หน่วยกิตจากกลุ่มนี้`,
    sourcePoolCourses: (count: number) => `เลือก ${count} วิชา`,
    sourcePoolProgressCredits: (current: number, target: number) => `ในแผนหรือเรียนจบแล้ว ${current} จาก ${target} หน่วยกิต`,
    sourcePoolProgressCourses: (current: number, target: number) => `อยู่ในแผนแล้ว ${current} จาก ${target} วิชา`,
    sourcePoolRemaining: (remaining: number, total: number) => `เหลือ ${remaining} จาก ${total} ตัวเลือก`,
    sourcePoolRoute: "เส้นทางที่เลือกได้",
    sourceUnmappedNotice: "แสดงเฉพาะวิชาที่มีประเภทอ้างอิงจากหลักสูตร",
    sourceEmpty: "ไม่มีวิชาที่จัดประเภทจากเอกสารเหลืออยู่นอกแผน",
    courseTypeRequired: "วิชาบังคับ",
    courseTypeChoice: "วิชาบังคับเลือก",
    courseTypeElective: "วิชาเลือก",
    sourceOffering: "รายวิชาที่เปิดสอนในเอกสารนี้",
    sourceOfferingHint: "รายวิชาเปิดสอนไม่ได้ยืนยันว่าเป็นวิชาบังคับของหลักสูตร",
    sourceNoCode: "เอกสารไม่ระบุรหัสวิชา",
    sourceNoName: "ไม่ระบุชื่อวิชา",
    findCourse: "ค้นหารายวิชานี้",
    planCourse: "วางแผนวิชานี้",
    feasibility: "ตรวจสอบความเป็นไปได้ของรายวิชา",
    feasibilityHint: "การค้นหารายวิชาจะแสดงวิชาที่เปิดสอนในภาคเรียนที่เลือก ส่วนข้อมูลวิชาบังคับก่อนยังไม่มีในแหล่งข้อมูลหลักสูตรที่ยืนยันไว้ จึงไม่คาดเดา",
    feasibilitySource: "เปิดแหล่งข้อมูลหลักสูตร",
    stillToPlan: "หน่วยกิตที่ยังต้องวางแผน",
    degreeCredits: "หน่วยกิตรวมของหลักสูตร",
    totalHint: "หักหน่วยกิตของวิชาที่เรียนจบ กำลังเรียน และวางแผนไว้แล้ว ต้องตรวจเกณฑ์ของแต่ละหมวดเพิ่มเติม",
    unavailable: "ยังไม่ยืนยัน",
    noCreditTarget: "ยังไม่มีข้อมูลยืนยันยอดหน่วยกิตของหลักสูตรนี้ ตรวจข้อกำหนดจากแหล่งข้อมูลหลักสูตรเพื่อวางแผนต่อ",
    configureTitle: "เลือกแผนการเรียนหรือเน้นหนักของคุณ",
    configureHint: "ข้อกำหนดอาจต่างกันตามตัวเลือกของคุณ เลือกให้ครบเพื่อดูวิชาและหน่วยกิตที่ยังขาด",
    configure: "เลือกข้อมูลหลักสูตร",
    coveredCredits: "แผนครอบคลุมยอดหน่วยกิตรวมแล้ว",
    coveredCreditsHint: "ตรวจว่ารายวิชาเข้าเกณฑ์ของแต่ละหมวดด้วย การวางแผนครบยังไม่ถือว่าเรียนจบ",
  },  en: {
    title: "What's missing from your plan",
    hint: "See what to add next, accounting for completed, in-progress, and planned courses.",
    required: "Required courses to review",
    choices: "Groups needing more course choices",
    credits: "Credit gaps by group",
    courseUnit: "courses",
    creditUnit: "credits",
    choose: "Choose",
    from: "more from these options. You do not need every course.",
    planner: "Open planner to add courses",
    covered: "All listed required courses are in your plan",
    coveredHint: "Check course statuses and group credits below. Being in your plan does not mean a course is completed.",
    limited: "A complete required-course list is not available for this program. Check the curriculum source before planning.",
    creditHint: "Fill each gap with courses eligible for that group. These gaps may overlap with the required courses above; do not add the totals together.",
    creditOptions: "Choose enough courses to fill the credit gap. You do not need every subject listed.",
    creditOpenOptions: "These are listed courses to review. Other courses may also count; check this group’s requirements in the curriculum source before choosing.",
    creditNoOptions: "No additional course codes are listed here. Check the group’s requirements in the curriculum source and browse courses in the planner.",
    creditSearch: "Search this group",
    creditSearchPlaceholder: "Course code or name",
    creditClearSearch: "Clear search",
    creditNoMatches: "No courses match. Try another code or name.",
    creditResultCount: (matching: number, total: number) => matching === total ? `${total} courses in this group` : `${matching} of ${total} courses match`,
    creditPage: (current: number, total: number) => `Page ${current} of ${total}`,
    creditPrevious: "Previous",
    creditNext: "Next",
    review: "Review unassigned courses below before adding new ones; they may belong to a group that still has a gap.",
    sourceTitle: "Courses found in the curriculum source",
    sourceHint: "Coded courses are compared with your plan. This section shows courses with a source-backed required, choice, or elective type; entries without a code may still need manual review.",
    sourceRequired: "Courses marked required in the source",
    sourceMapped: "Elective and choice pools for this faculty and major",
    sourcePoolUnknown: "The source does not clearly state a credit or course-count target for this pool.",
    sourcePoolOptional: "These are options, not courses you must all take. Choose only enough to meet the pool requirement.",
    sourcePoolCredits: (count: number) => `${count} credits required from this pool`,
    sourcePoolCourses: (count: number) => `Choose ${count} ${count === 1 ? "course" : "courses"}`,
    sourcePoolProgressCredits: (current: number, target: number) => `${current} of ${target} credits are planned, in progress, or completed`,
    sourcePoolProgressCourses: (current: number, target: number) => `${current} of ${target} courses are in your plan`,
    sourcePoolRemaining: (remaining: number, total: number) => `${remaining} of ${total} options remain`,
    sourcePoolRoute: "Available routes",
    sourceUnmappedNotice: "Only courses with a source-backed type are shown here.",
    sourceEmpty: "No categorized source courses remain outside your plan.",
    courseTypeRequired: "Required",
    courseTypeChoice: "Choice",
    courseTypeElective: "Elective",
    sourceOffering: "Courses offered in this source",
    sourceOfferingHint: "Course offerings do not confirm that a course is required for the degree.",
    sourceNoCode: "Course code not listed in the source",
    sourceNoName: "Course name not listed",
    findCourse: "Find this course",
    planCourse: "Plan this course",
    feasibility: "Check course feasibility",
    feasibilityHint: "Course search shows verified offerings for the selected term. The saved curriculum sources do not include verified prerequisite data, so prerequisites are left unconfirmed.",
    feasibilitySource: "Open the curriculum source",
    stillToPlan: "Credits still to plan",
    degreeCredits: "Total degree credits",
    totalHint: "Completed, in-progress, and planned credits are already subtracted. Each curriculum group still needs to meet its own requirements.",
    unavailable: "Not verified",
    noCreditTarget: "A verified credit target is not available for this program yet. Use the curriculum source to check the requirements before planning more courses.",
    configureTitle: "Choose your route or concentration",
    configureHint: "Requirements depend on your selection. Complete your academic profile to see the courses and credits still missing.",
    configure: "Choose curriculum options",
    coveredCredits: "Your plan covers the total credit target",
    coveredCreditsHint: "Check that the courses meet each group’s requirements too. A complete plan does not mean the courses are completed.",
  },
};

function uniqueCourses(courses: CurriculumCourse[]) {
  const seen = new Set<string>();
  return courses.filter((course) => {
    const key = course.code ? normalizeCourseCode(course.code) : `${course.nameTh ?? ""}:${course.nameEn ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type SourceOptionPoolTarget = {
  requiredCredits?: number;
  requiredCourses?: number;
  requirement?: GraduationProgress["requirements"][number];
  group?: RequirementGroupProgress;
};

type SourceOptionPool = {
  key: string;
  category: "choice" | "elective";
  groupTh: string | null;
  groupEn: string | null;
  majorHeading: string | null;
  courses: CurriculumCourse[];
  allCourses: CurriculumCourse[];
  target: SourceOptionPoolTarget | null;
};

function exactCourseCodeSet(left: string[], right: string[]) {
  const leftCodes = new Set(left.map(normalizeCourseCode).filter(Boolean));
  const rightCodes = new Set(right.map(normalizeCourseCode).filter(Boolean));
  return leftCodes.size > 0 && leftCodes.size === rightCodes.size && [...leftCodes].every((code) => rightCodes.has(code));
}

function flattenRequirementGroups(groups: RequirementGroupProgress[]): RequirementGroupProgress[] {
  return groups.flatMap((group) => [group, ...flattenRequirementGroups(group.childGroups)]);
}

function sumSubgroupCreditTargets(groups: RequirementGroupProgress[]): number {
  return groups.reduce((total, group) => total + (group.requiredCredits ?? sumSubgroupCreditTargets(group.childGroups)), 0);
}

function creditGroupCourseOptions(
  group: RequirementGroupProgress,
  progress: GraduationProgress,
  courseList: CurriculumCourseList | null | undefined,
  plannedCodes: Set<string>,
  groupsById: Map<string, RequirementGroupProgress>,
) {
  const codes = new Set<string>();
  let openOptions = false;
  const allowed = (candidate: RequirementGroupProgress, code: string) => {
    const number = code.match(/^[A-Z]+(\d{3})[A-Z]?$/)?.[1];
    const level = number ? Math.floor(Number(number) / 100) * 100 : null;
    const seen = new Set<string>();
    let current: RequirementGroupProgress | undefined = candidate;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      if (current.excludeCourseCodes?.some((excluded) => normalizeCourseCode(excluded) === code)
        || current.excludeCoursePrefixes?.some((prefix) => code.startsWith(normalizeCourseCode(prefix)))
        || (level !== null && current.excludeCourseLevels?.includes(level))) return false;
      if (current.conditionalCourseExclusions?.some((rule) =>
        rule.excludeCourseCodes.some((excluded) => normalizeCourseCode(excluded) === code)
          && groupsById.get(rule.whenGroupId)?.matchedCourseCodes.some((matched) =>
            rule.whenCourseCodes.some((trigger) => normalizeCourseCode(trigger) === normalizeCourseCode(matched))),
      )) return false;
      current = current.parentId ? groupsById.get(current.parentId) : undefined;
    }
    return true;
  };

  for (const candidate of flattenRequirementGroups([group])) {
    const requirements = progress.requirements.filter((requirement) =>
      (requirement.groupId ?? requirement.id) === candidate.id,
    );
    const namedCodes = new Set([
      ...(candidate.courseCodes ?? []),
      ...(candidate.exclusiveCourseGroups ?? []).flatMap((route) => route.courseCodes),
      ...requirements.flatMap((requirement) => requirement.courseCodes ?? []),
    ].map(normalizeCourseCode).filter(Boolean));
    const prefixes = [...(candidate.coursePrefixes ?? []), ...requirements.flatMap((requirement) => requirement.coursePrefixes ?? [])]
      .map(normalizeCourseCode).filter(Boolean);
    const isOpen = !namedCodes.size && !prefixes.length && !candidate.childGroups.length;
    openOptions ||= isOpen || Boolean(candidate.allowManualOutsideCourses);
    const add = (code: string) => {
      if (!plannedCodes.has(code) && allowed(candidate, code)) codes.add(code);
    };
    namedCodes.forEach(add);
    for (const course of courseList?.courses ?? []) {
      if (!course.code) continue;
      const code = normalizeCourseCode(course.code);
      const number = code.match(/^[A-Z]+(\d{3})[A-Z]?$/)?.[1];
      const level = number ? Math.floor(Number(number) / 100) * 100 : null;
      const outsideLevelAllowed = !candidate.manualOutsideCourseLevels?.length
        || (level !== null && candidate.manualOutsideCourseLevels.includes(level));
      if (namedCodes.has(code) || prefixes.some((prefix) => code.startsWith(prefix))
        || (isOpen && outsideLevelAllowed && course.category !== "required" && courseList?.sourceKind !== "course-offering")) add(code);
    }
  }
  return { codes: [...codes], openOptions };
}

function sourceOptionPoolTarget(courses: CurriculumCourse[], progress: GraduationProgress): SourceOptionPoolTarget | null {
  const courseCodes = courses.flatMap((course) => course.code ? [course.code] : []);
  const headingTarget = courses[0] ? parseCurriculumOptionPoolTarget(courses[0].groupTh, courses[0].groupEn) : null;
  const matchingGroups = flattenRequirementGroups(progress.courseGroups).filter((group) =>
    Boolean(group.courseCodes?.length) && exactCourseCodeSet(courseCodes, group.courseCodes ?? []),
  );
  if (matchingGroups.length === 1) {
    const group = matchingGroups[0];
    return {
      ...(headingTarget ?? {}),
      ...(group.requiredCredits !== undefined ? { requiredCredits: group.requiredCredits } : {}),
      ...(group.requiredCourses !== undefined ? { requiredCourses: group.requiredCourses } : {}),
      group,
    };
  }

  const matchingRequirements = progress.requirements.filter((requirement) => {
    if (!requirement.courseCodes?.length || !exactCourseCodeSet(courseCodes, requirement.courseCodes)) return false;
    return requirement.requiredCredits !== undefined || requirement.requiredCourses !== undefined;
  });

  if (matchingRequirements.length === 1) {
    const requirement = matchingRequirements[0];
    return {
      ...(headingTarget ?? {}),
      ...(requirement.requiredCredits !== undefined ? { requiredCredits: requirement.requiredCredits } : {}),
      ...(requirement.requiredCourses !== undefined ? { requiredCourses: requirement.requiredCourses } : {}),
      requirement,
    };
  }

  return headingTarget;
}

function buildSourceOptionPools(courseList: CurriculumCourseList | null | undefined, progress: GraduationProgress, plannedCodes: Set<string>): SourceOptionPool[] {
  if (!courseList || courseList.sourceKind === "course-offering") return [];
  const groupedCourses = new Map<string, { category: "choice" | "elective"; groupTh: string | null; groupEn: string | null; majorHeading: string | null; courses: CurriculumCourse[] }>();
  for (const course of courseList?.courses ?? []) {
    if (course.category !== "choice" && course.category !== "elective") continue;
    const groupTh = course.groupTh?.trim() || null;
    const groupEn = course.groupEn?.trim() || null;
    const majorHeading = course.majorHeading?.trim() || null;
    const key = JSON.stringify([course.category, groupTh?.toLocaleLowerCase() ?? "", groupEn?.toLocaleLowerCase() ?? "", majorHeading?.toLocaleLowerCase() ?? ""]);
    const group = groupedCourses.get(key) ?? { category: course.category, groupTh, groupEn, majorHeading, courses: [] };
    group.courses.push(course);
    groupedCourses.set(key, group);
  }

  return [...groupedCourses].flatMap(([key, group]) => {
    const allCourses = uniqueCourses(group.courses);
    const courses = allCourses.filter((course) => !course.code || !plannedCodes.has(normalizeCourseCode(course.code)));
    if (!courses.length) return [];
    return [{ ...group, key, courses, allCourses, target: sourceOptionPoolTarget(allCourses, progress) }];
  });
}

const CREDIT_GROUP_PAGE_SIZE = 6;
const CREDIT_GROUP_BROWSE_THRESHOLD = 8;

function CreditGapGroup({ group, title, language, sourceCoursesByCode, sourceHref }: {
  group: RequirementGroupProgress & { missing: number; codes: string[]; openOptions: boolean };
  title: string;
  language: Language;
  sourceCoursesByCode: Map<string, CurriculumCourse>;
  sourceHref?: string | null;
}) {
  const labels = copy[language];
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = group.codes.length <= CREDIT_GROUP_BROWSE_THRESHOLD ? Math.max(1, group.codes.length) : CREDIT_GROUP_PAGE_SIZE;
  const search = query.trim().toLocaleLowerCase();
  const filteredCodes = search ? group.codes.filter((code) => {
    const course = sourceCoursesByCode.get(normalizeCourseCode(code));
    return [code, course?.nameTh, course?.nameEn].some((value) => value?.toLocaleLowerCase().includes(search));
  }) : group.codes;
  const pageCount = Math.max(1, Math.ceil(filteredCodes.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleCodes = filteredCodes.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const courseHref = (code: string, intent: "find" | "plan") => `/?course=${encodeURIComponent(code)}&intent=${intent}`;

  return (
    <details className={`${styles.gapGroupDisclosure} ${styles.creditGroupDisclosure}`} name="credit-gap-groups">
      <summary>
        <strong>{title}</strong>
        <small>{group.codes.length} {labels.courseUnit}</small>
        <span>{group.missing} {labels.creditUnit}</span>
        <ChevronDown aria-hidden="true" size={16} />
      </summary>
      <div className={styles.creditGroupBody}>
        <p>{group.codes.length ? labels.creditOptions : labels.creditNoOptions}</p>
        {group.openOptions && group.codes.length > 0 && <p>{labels.creditOpenOptions}</p>}
        {group.codes.length > CREDIT_GROUP_BROWSE_THRESHOLD && (
          <div className={styles.creditGroupSearch}>
            <label htmlFor={`credit-search-${group.id}`}>{labels.creditSearch}</label>
            <div className={styles.creditGroupSearchField}>
              <Search aria-hidden="true" size={16} />
              <input
                id={`credit-search-${group.id}`}
                type="search"
                value={query}
                placeholder={labels.creditSearchPlaceholder}
                onChange={(event) => { setQuery(event.target.value); setPage(0); }}
              />
              {query && <button type="button" aria-label={labels.creditClearSearch} onClick={() => { setQuery(""); setPage(0); }}><X aria-hidden="true" size={15} /></button>}
            </div>
          </div>
        )}
        {group.codes.length > 0 && <>
          <div className={styles.creditGroupResults} aria-live="polite">{labels.creditResultCount(filteredCodes.length, group.codes.length)}</div>
          {filteredCodes.length ? (
            <ul className={styles.creditCourseList} aria-label={title}>
              {visibleCodes.map((code) => {
                const course = sourceCoursesByCode.get(normalizeCourseCode(code));
                const courseName = course && (language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh);
                return <li key={code}>
                  <div className={styles.creditCourseIdentity}>
                    <code>{code}</code>
                    {courseName && <span>{courseName}</span>}
                  </div>
                  <div className={styles.creditCourseActions}>
                    <Link aria-label={`${labels.findCourse}: ${code}`} href={courseHref(code, "find")}>{labels.findCourse}</Link>
                    <Link aria-label={`${labels.planCourse}: ${code}`} href={courseHref(code, "plan")}>{labels.planCourse}</Link>
                  </div>
                </li>;
              })}
            </ul>
          ) : <p className={styles.creditGroupEmpty}>{labels.creditNoMatches}</p>}
          {pageCount > 1 && <nav className={styles.creditGroupPagination} aria-label={`${title}: ${labels.creditPage(currentPage + 1, pageCount)}`}>
            <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{labels.creditPrevious}</button>
            <span>{labels.creditPage(currentPage + 1, pageCount)}</span>
            <button type="button" disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>{labels.creditNext}</button>
          </nav>}
        </>}
        {(group.openOptions || !group.codes.length) && <div className={styles.creditGroupLinks}>
          <Link className={styles.sourceLink} href="/">{labels.planner}<ArrowUpRight aria-hidden="true" size={14} /></Link>
          {sourceHref && <a className={styles.sourceLink} href={sourceHref} rel="noreferrer" target="_blank">{labels.feasibilitySource}<ArrowUpRight aria-hidden="true" size={14} /></a>}
        </div>}
      </div>
    </details>
  );
}

export default function StudyPlanGaps({ progress, language, courseList, sourceHref, sourceNote, configurationRequired = false, onConfigure }: {
  progress: GraduationProgress;
  language: Language;
  courseList?: CurriculumCourseList | null;
  sourceHref?: string | null;
  sourceNote?: string | null;
  configurationRequired?: boolean;
  onConfigure?: () => void;
}) {
  const labels = copy[language];
  const plannedCodes = new Set(progress.courseProgress.map((course) => normalizeCourseCode(course.code)));
  const courseRequirements = progress.requirements.filter((requirement) => requirement.type === "courses");
  const gaps = courseRequirements.flatMap((requirement) => {
    const codes = [...new Set((requirement.courseCodes ?? []).map(normalizeCourseCode).filter(Boolean))];
    const needed = Math.max((requirement.requiredCourses ?? codes.length) - new Set(requirement.matchedCourseCodes.map(normalizeCourseCode)).size, 0);
    if (!needed) return [];
    const prefixes = (requirement.coursePrefixes ?? []).map(normalizeCourseCode).filter(Boolean);
    const matchedCodes = new Set(requirement.matchedCourseCodes.map(normalizeCourseCode));
    const prefixOptions = (courseList?.courses ?? []).flatMap((course) => {
      const code = normalizeCourseCode(course.code ?? "");
      return code && prefixes.some((prefix) => code.startsWith(prefix))
        && !plannedCodes.has(code) && !matchedCodes.has(code) ? [code] : [];
    });
    return [{
      ...requirement,
      needed,
      // Prefix-based requirements also allow alternatives beyond named codes.
      isChoice: (requirement.requiredCourses ?? codes.length) < codes.length || Boolean(requirement.coursePrefixes?.length),
      missing: [...new Set([...requirement.missingCourseCodes, ...prefixOptions].map(normalizeCourseCode).filter(Boolean))],
    }];
  });
  const required = gaps.filter((gap) => !gap.isChoice && gap.missing.length);
  const choices = gaps.filter((gap) => gap.isChoice);
  const requiredCount = new Set(required.flatMap((gap) => gap.missing)).size;
  const allGroups = flattenRequirementGroups(progress.courseGroups);
  const groupsById = new Map(allGroups.map((group) => [group.id, group]));
  const creditGroups = allGroups.filter((group) =>
    group.requiredCredits === undefined || sumSubgroupCreditTargets(group.childGroups) < group.requiredCredits,
  ).flatMap((group) => {
    const missing = Math.max((group.requiredCredits ?? 0) - group.completedCredits - group.inProgressCredits - group.plannedCredits, 0);
    return missing ? [{ ...group, missing, ...creditGroupCourseOptions(group, progress, courseList, plannedCodes, groupsById) }] : [];
  });
  const name = (item: { nameTh: string; nameEn: string }) => language === "th" ? item.nameTh : item.nameEn;
  const optionPools = buildSourceOptionPools(courseList, progress, plannedCodes);
  const sourceCourses = (courseList?.courses ?? []).filter((course) => !course.code || !plannedCodes.has(normalizeCourseCode(course.code)));
  const categoryOrder = { required: 0, choice: 1, elective: 2, listed: 3 };
  const uniqueSourceCourses = uniqueCourses([...sourceCourses].sort((left, right) =>
    Number(right.typeMapping === "faculty-major-source") - Number(left.typeMapping === "faculty-major-source")
      || categoryOrder[left.category] - categoryOrder[right.category]));
  const sourceRequired = uniqueCourses(uniqueSourceCourses.filter((course) => course.category === "required"));
  const sourceOptions = uniqueCourses(uniqueSourceCourses.filter((course) =>
    (course.category === "choice" || course.category === "elective") && course.typeMapping !== "faculty-major-source"));
  const sourceMapped = uniqueCourses(uniqueSourceCourses.filter((course) => course.typeMapping === "faculty-major-source"));
  const sourceUnmappedCount = uniqueSourceCourses.filter((course) => course.category === "listed").length;
  const isCourseOffering = courseList?.sourceKind === "course-offering";
  const requirementCodes = new Set(courseRequirements.flatMap((requirement) => (requirement.courseCodes ?? []).map(normalizeCourseCode)));
  const sourceRequiredExtra = sourceRequired.filter((course) =>
    course.typeMapping !== "faculty-major-source" && (!course.code || !requirementCodes.has(normalizeCourseCode(course.code))));
  const mappedRequiredCourses = sourceMapped.filter((course) => course.category === "required");
  const sourceRequiredToShow = uniqueCourses([...sourceRequiredExtra, ...mappedRequiredCourses]);
  const sourceExtraCourses = isCourseOffering
    ? uniqueCourses([...sourceRequiredExtra, ...sourceOptions, ...sourceMapped])
    : uniqueCourses([...sourceRequiredToShow, ...optionPools.flatMap((pool) => pool.courses)]);
  const hasSourceRequiredCourses = !isCourseOffering && sourceRequired.length > 0;
  const uncodedRequiredCount = sourceRequiredExtra.filter((course) => !course.code).length;
  const requiredCourseCount = courseRequirements.length ? requiredCount + uncodedRequiredCount
    : hasSourceRequiredCourses ? sourceRequired.length : null;
  const choiceCount = courseRequirements.length ? choices.reduce((count, gap) => count + gap.needed, 0) : null;
  const sourceCoursesByCode = new Map<string, CurriculumCourse>();
  for (const course of courseList?.courses ?? []) {
    if (!course.code) continue;
    const code = normalizeCourseCode(course.code);
    const existing = sourceCoursesByCode.get(code);
    if (!existing || (course.category === "required" && existing.category !== "required")) {
      sourceCoursesByCode.set(code, course);
    }
  }
  const courseNameForCode = (code: string) => {
    const course = sourceCoursesByCode.get(normalizeCourseCode(code));
    return course && (language === "th"
      ? course.nameTh || course.nameEn
      : course.nameEn || course.nameTh);
  };
  const sourceLabel = (course: CurriculumCourse) => language === "th"
    ? course.nameTh || course.nameEn || labels.sourceNoName
    : course.nameEn || course.nameTh || labels.sourceNoName;
  const courseTypeLabel = (course: CurriculumCourse) => course.category === "required"
    ? labels.courseTypeRequired
    : course.category === "choice" ? labels.courseTypeChoice : labels.courseTypeElective;
  const renderSourceCourses = (courses: CurriculumCourse[]) => (
    <ul className={styles.sourceCourseList}>
      {courses.map((course, index) => (
        <li key={`${course.code ?? course.nameEn ?? course.nameTh}-${course.page}-${index}`}>
          {course.code ? <code>{course.code}</code> : <code>{labels.sourceNoCode}</code>}
          <span>{sourceLabel(course)}</span>
          {course.category !== "listed" && <small className={styles.sourceCourseType}>{courseTypeLabel(course)}</small>}
          {course.credits !== null && <small>{course.credits} {labels.creditUnit}</small>}
          {course.code && (
            <div className={styles.sourceCourseActions}>
              <Link aria-label={`${labels.findCourse}: ${course.code}`} href={plannerAction(course.code, "find")}>{labels.findCourse}<ArrowUpRight aria-hidden="true" size={12} /></Link>
              <Link aria-label={`${labels.planCourse}: ${course.code}`} href={plannerAction(course.code, "plan")}>{labels.planCourse}</Link>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
  const optionPoolName = (pool: SourceOptionPool) => {
    const title = language === "th" ? pool.groupTh || pool.groupEn : pool.groupEn || pool.groupTh;
    return [title || (pool.category === "elective" ? labels.courseTypeElective : labels.courseTypeChoice), pool.majorHeading]
      .filter(Boolean)
      .join(" · ");
  };
  const optionPoolTargetLabel = (target: SourceOptionPoolTarget | null) => {
    if (!target) return labels.sourcePoolUnknown;
    return [
      target.requiredCredits !== undefined ? labels.sourcePoolCredits(target.requiredCredits) : null,
      target.requiredCourses !== undefined ? labels.sourcePoolCourses(target.requiredCourses) : null,
    ].filter(Boolean).join(" · ") || labels.sourcePoolUnknown;
  };
  const optionPoolProgressLabel = (target: SourceOptionPoolTarget | null) => {
    if (target?.group) {
      const progressLabels = [
        target.requiredCredits !== undefined ? labels.sourcePoolProgressCredits(
          target.group.completedCredits + target.group.inProgressCredits + target.group.plannedCredits,
          target.requiredCredits,
        ) : null,
        target.requiredCourses !== undefined ? labels.sourcePoolProgressCourses(
          target.group.matchedCourseCodes.length,
          target.requiredCourses,
        ) : null,
      ].filter(Boolean);
      return progressLabels.length ? progressLabels.join(" · ") : null;
    }
    const requirement = target?.requirement;
    if (!requirement) return null;
    const progressLabels = [
      target.requiredCredits !== undefined ? labels.sourcePoolProgressCredits(
        requirement.completedCredits + requirement.inProgressCredits + requirement.plannedCredits,
        target.requiredCredits,
      ) : null,
      target.requiredCourses !== undefined ? labels.sourcePoolProgressCourses(
        requirement.matchedCourseCodes.length,
        target.requiredCourses,
      ) : null,
    ].filter(Boolean);
    return progressLabels.length ? progressLabels.join(" · ") : null;
  };
  const optionPoolRoutes = (courses: CurriculumCourse[]) => {
    const groups = new Map<string, CurriculumCourse[]>();
    for (const course of courses) {
      const groupName = language === "th" ? course.optionGroupTh || course.optionGroupEn : course.optionGroupEn || course.optionGroupTh;
      const group = groups.get(groupName ?? "") ?? [];
      group.push(course);
      groups.set(groupName ?? "", group);
    }
    return [...groups];
  };
  const plannerAction = (code: string, intent: "find" | "plan") => `/?course=${encodeURIComponent(code)}&intent=${intent}`;
  const renderMissingCode = (code: string, showIcon = false) => (
    <li key={code} className={styles.actionableGapCode}>
      {showIcon && <CircleDashed aria-hidden="true" size={14} />}
      <span className={styles.actionableGapCourseDetails}>
        <code>{code}</code>
        {courseNameForCode(code) && <small>{courseNameForCode(code)}</small>}
      </span>
      <div>
        <Link aria-label={`${labels.findCourse}: ${code}`} href={plannerAction(code, "find")}>{labels.findCourse}</Link>
        <Link aria-label={`${labels.planCourse}: ${code}`} href={plannerAction(code, "plan")}>{labels.planCourse}</Link>
      </div>
    </li>
  );

  return (
    <section id="study-plan-gaps" className={styles.planGaps} aria-labelledby="study-plan-gaps-title">
      <div className={styles.gapsHeader}>
        <div>
          <h2 id="study-plan-gaps-title"><ListChecks aria-hidden="true" size={21} />{labels.title}</h2>
          <p>{labels.hint}</p>
        </div>
        <Link href="/">{labels.planner}<ArrowUpRight aria-hidden="true" size={17} /></Link>
      </div>

      {sourceNote && <p className={styles.gapsNotice}>{sourceNote}</p>}

      {configurationRequired ? (
        <div className={styles.gapConfiguration}>
          <span><Settings2 aria-hidden="true" size={22} /></span>
          <div><strong>{labels.configureTitle}</strong><p>{labels.configureHint}</p></div>
          {onConfigure && <button className={styles.gapConfigureButton} onClick={onConfigure} type="button">{labels.configure}<ArrowUpRight aria-hidden="true" size={16} /></button>}
        </div>
      ) : <>
      <div className={styles.gapSummary}>
        <div><span>{labels.required}</span><strong>{requiredCourseCount ?? "—"}</strong><small>{requiredCourseCount === null ? labels.unavailable : labels.courseUnit}</small></div>
        <div><span>{labels.choices}</span><strong>{choiceCount ?? "—"}</strong><small>{choiceCount === null ? labels.unavailable : labels.courseUnit}</small></div>
        <div><span>{labels.stillToPlan}</span><strong>{progress.remainingCredits ?? "—"}</strong><small>{progress.remainingCredits === null ? labels.unavailable : labels.creditUnit}</small></div>
      </div>

      {progress.courseProgress.some((course) => course.primaryGroupId === null) && <p className={styles.gapsNotice}>{labels.review}</p>}

      {required.length > 0 && (
        <div className={styles.gapSection}>
          <h3>{labels.required}<span>{requiredCount} {labels.courseUnit}</span></h3>
          <ul className={styles.gapGrid}>
            {required.map((gap) => (
              <li key={gap.id}>
                <details className={styles.gapGroupDisclosure} open>
                <summary><strong>{name(gap)}</strong><span>{gap.missing.length} {labels.courseUnit}</span><ChevronDown aria-hidden="true" size={16} /></summary>
                <ul className={styles.gapCodes} aria-label={name(gap)}>
                    {gap.missing.map((code) => renderMissingCode(code, true))}
                </ul>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}

      {choices.length > 0 && (
        <div className={styles.gapSection}>
          <h3>{labels.choices}</h3>
          <ul className={styles.gapGrid}>
            {choices.map((gap) => (
              <li key={gap.id}>
                <details className={styles.gapGroupDisclosure}>
                <summary><strong>{name(gap)}</strong><span>{labels.choose} {gap.needed} {labels.courseUnit}</span><ChevronDown aria-hidden="true" size={16} /></summary>
                <p><strong>{labels.choose} {gap.needed} {language === "en" && gap.needed === 1 ? "course" : labels.courseUnit}</strong> {labels.from}</p>
                <ul className={styles.gapCodes} aria-label={name(gap)}>
                  {gap.missing.map((code) => renderMissingCode(code))}
                  {(gap.coursePrefixes ?? []).map((prefix) => <li key={prefix}><code>{prefix}…</code></li>)}
                </ul>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!courseRequirements.length && !hasSourceRequiredCourses ? <p className={styles.gapsNotice}>{labels.limited}</p>
        : !gaps.length && <div className={styles.gapCovered}><CheckCircle2 aria-hidden="true" size={20} /><div><strong>{labels.covered}</strong><p>{labels.coveredHint}</p></div></div>}

      {progress.remainingCredits === null ? (
        <div className={styles.gapSourceNotice}>
          <BookOpenCheck aria-hidden="true" size={21} />
          <div><strong>{labels.unavailable}</strong><p>{labels.noCreditTarget}</p>
            {sourceHref && <a className={styles.sourceLink} href={sourceHref} rel="noreferrer" target="_blank">{labels.feasibilitySource}<ArrowUpRight aria-hidden="true" size={14} /></a>}
          </div>
        </div>
      ) : !creditGroups.length && (
        progress.remainingCredits > 0 ? (
          <div className={styles.gapSection}>
            <h3>{labels.stillToPlan}</h3><p>{labels.totalHint}</p>
            <ul className={styles.creditGapList}><li><span>{labels.degreeCredits}</span><strong>{progress.remainingCredits} {labels.creditUnit}</strong></li></ul>
          </div>
        ) : <div className={styles.gapCovered}><CheckCircle2 aria-hidden="true" size={20} /><div><strong>{labels.coveredCredits}</strong><p>{labels.coveredCreditsHint}</p></div></div>
      )}

      {courseList && (
        <details className={`${styles.gapSection} ${styles.sourceReferenceDisclosure}`}>
          <summary>{labels.sourceTitle}<span>{sourceExtraCourses.length} {labels.courseUnit}</span><ChevronDown aria-hidden="true" size={17} /></summary>
          <p>{courseList.sourceKind === "course-offering" ? labels.sourceOfferingHint : labels.sourceHint}</p>
          {sourceUnmappedCount > 0 && <p className={styles.gapsNotice}>{labels.sourceUnmappedNotice}</p>}
          {!sourceExtraCourses.length && !sourceUnmappedCount && <p className={styles.gapsNotice}>{labels.sourceEmpty}</p>}
          {sourceHref && <a className={styles.sourceLink} href={sourceHref} rel="noreferrer" target="_blank">{language === "th" ? "เปิดเอกสารหลักสูตร" : "Open curriculum source"}</a>}
          {courseList.sourceKind === "course-offering" ? (
            sourceExtraCourses.length > 0 && (
              <details className={styles.sourceCourseDetails} open>
                <summary>{labels.sourceOffering}<span>{sourceExtraCourses.length}</span><ChevronDown aria-hidden="true" size={16} /></summary>
                {renderSourceCourses(sourceExtraCourses)}
              </details>
            )
          ) : (
            <>
              {sourceRequiredToShow.length > 0 && <div className={styles.sourceCourseGroup}><h4>{labels.sourceRequired}</h4>{renderSourceCourses(sourceRequiredToShow)}</div>}
              {optionPools.length > 0 && (
                <details className={styles.sourceCourseDetails}>
                  <summary>{labels.sourceMapped}<span>{optionPools.reduce((count, pool) => count + pool.courses.length, 0)}</span><ChevronDown aria-hidden="true" size={16} /></summary>
                  {optionPools.map((pool) => {
                    const poolTarget = optionPoolTargetLabel(pool.target);
                    const routeGroups = optionPoolRoutes(pool.courses);
                    const hasMultipleRoutes = routeGroups.filter(([route]) => Boolean(route)).length > 1;
                    return (
                      <details className={styles.sourceCoursePool} key={pool.key}>
                        <summary>
                          <span>{optionPoolName(pool)}</span>
                          <small>{labels.sourcePoolRemaining(pool.courses.length, pool.allCourses.length)} · {poolTarget}</small>
                          <ChevronDown aria-hidden="true" size={15} />
                        </summary>
                        <p>{labels.sourcePoolOptional}</p>
                        {optionPoolProgressLabel(pool.target) && <p>{optionPoolProgressLabel(pool.target)}</p>}
                        {hasMultipleRoutes ? routeGroups.map(([route, courses]) => (
                          <div className={styles.sourceCoursePoolRoute} key={route}>
                            <h5>{route || labels.sourcePoolRoute}</h5>
                            {renderSourceCourses(courses)}
                          </div>
                        )) : renderSourceCourses(pool.courses)}
                      </details>
                    );
                  })}
                </details>
              )}
            </>
          )}
        </details>
      )}

      {creditGroups.length > 0 && (
        <div className={styles.gapSection}>
          <h3>{labels.credits}</h3>
          <p>{labels.creditHint}</p>
          <ul className={`${styles.gapGrid} ${styles.creditGapGrid}`}>
            {creditGroups.map((group) => (
              <li key={group.id}>
                <CreditGapGroup group={group} title={name(group)} language={language} sourceCoursesByCode={sourceCoursesByCode} sourceHref={sourceHref} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className={styles.feasibilityNotice}>
        <summary>{labels.feasibility}<ChevronDown aria-hidden="true" size={16} /></summary>
        <p>{labels.feasibilityHint}</p>
        {sourceHref && <a href={sourceHref} rel="noreferrer" target="_blank">{labels.feasibilitySource}<ArrowUpRight aria-hidden="true" size={14} /></a>}
      </details>
      </>}
    </section>
  );
}
