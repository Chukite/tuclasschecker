"use client";

import { useRef, useState } from "react";
import { BookOpenCheck, CalendarDays, Check, CircleAlert, Cloud, Download, GraduationCap, KeyRound, Play, RotateCcw, Search, Settings2, Square } from "lucide-react";
import GuideCursor, { useGuideCursor, type GuideCursorAction } from "./GuideCursor";
import PlannerCourseResult from "./PlannerCourseResult";
import PlannerSearchFields, { PlannerSearchButton } from "./PlannerSearchFields";
import PlannerTimetable from "./PlannerTimetable";
import { PlannerCredits, PlannerEmptySchedule, PlannerPlanControls, PlannerStatus } from "./PlannerPlanControls";
import PlannerExportActions from "./PlannerExportActions";
import GraduationCreditSummary from "./GraduationCreditSummary";
import { CourseProgressRow } from "./GraduationProgress";
import CurriculumChecklist from "./CurriculumChecklist";
import ScheduleSeedModal from "./ScheduleSeedModal";
import AccountDisplaySettings from "./AccountDisplaySettings";
import { findConflicts } from "@/lib/schedule";
import { createScheduleSeed } from "@/lib/schedule-seed";
import { plannerCopy } from "@/lib/planner-copy";
import { guideCourse } from "@/lib/guide-sample";
import type { GuideScene } from "@/lib/how-to-guide";
import type { UpdateDemoData } from "@/lib/update-demo-data";
import type { CampusFilter } from "@/lib/campus";
import type { TimetableStyle } from "@/lib/appwrite";
import type { CourseProgressStatus, Language, PlannedCourse } from "@/lib/types";
import planner from "./Planner.module.css";
import report from "./GraduationReport.module.css";
import styles from "./GuideVisual.module.css";

export const guideIcons = {
  search: Search, plan: CalendarDays, conflicts: CircleAlert, exemptions: GraduationCap,
  report: BookOpenCheck, curriculum: GraduationCap, sharing: KeyRound, exports: Download,
  account: Cloud, settings: Settings2,
};

const secondCourse: PlannedCourse = {
  ...guideCourse, id: "guide-tu100", code: "TU100", nameTh: "พลเมืองกับความรับผิดชอบต่อสังคม",
  nameEn: "Civic engagement", studyTime: "MON 10:00-13:00",
};

const tasks: Record<Language, Record<GuideScene, string>> = {
  en: {
    search: "Search for EL105, then read the section before adding it.",
    plan: "Add EL105, then switch the year or term to see where it was saved.",
    conflicts: "These classes overlap. Switch TU100 to section 910002.",
    exemptions: "Select Exempt course and watch the All years total.",
    report: "Change EL105 from In your plan to Completed.",
    curriculum: "Open a course group to see the courses counted toward it.",
    sharing: "Explore Share plan and Import plan using this sample Seed.",
    exports: "Choose a format to see what that export contains.",
    account: "Watch the save indicator change from local saving to account sync.",
    settings: "Change the timetable layout to 90-minute periods.",
  },
  th: {
    search: "ลองค้นหา EL105 แล้วอ่านรายละเอียดกลุ่มเรียนก่อนเพิ่มวิชา",
    plan: "เพิ่ม EL105 แล้วลองสลับชั้นปีหรือภาคเพื่อดูว่าวิชาถูกเก็บไว้ที่ไหน",
    conflicts: "สองวิชานี้เรียนชนกัน ลองเปลี่ยน TU100 เป็นกลุ่ม 910002",
    exemptions: "กดยกเว้นวิชา แล้วดูหน่วยกิตรวมทุกปีที่เพิ่มขึ้น",
    report: "เปลี่ยนสถานะ EL105 จากอยู่ในแผนเป็นเรียนจบแล้ว",
    curriculum: "เปิดชื่อหมวดเพื่อดูวิชาที่นับหน่วยกิตอยู่ในหมวดนั้น",
    sharing: "ลองแท็บแชร์แผนและนำเข้าแผนด้วย Seed ตัวอย่างนี้",
    exports: "เลือกรูปแบบเพื่อดูว่าการส่งออกแต่ละแบบมีอะไรบ้าง",
    account: "ดูสถานะการบันทึกเปลี่ยนจากบันทึกในเครื่องเป็นซิงก์กับบัญชี",
    settings: "ลองเปลี่ยนรูปแบบตารางเป็นคาบเรียน 90 นาที",
  },
};

export default function GuideVisual({ language, scene, compact = false, data }: {
  language: Language; scene: GuideScene; compact?: boolean; data?: UpdateDemoData;
}) {
  const th = language === "th";
  const t = plannerCopy[language];
  const [query, setQuery] = useState("EL105");
  const [searched, setSearched] = useState(false);
  const [added, setAdded] = useState(compact && scene === "plan");
  const [addedYear, setAddedYear] = useState(1);
  const [exempted, setExempted] = useState(false);
  const [resolved, setResolved] = useState(false);
  const [status, setStatus] = useState<CourseProgressStatus>("planned");
  const [year, setYear] = useState(1);
  const [term, setTerm] = useState<1 | 2 | 3>(1);
  const [academicYear, setAcademicYear] = useState(2569);
  const [campus, setCampus] = useState<CampusFilter>("all");
  const [layout, setLayout] = useState<TimetableStyle>("classic");
  const [notice, setNotice] = useState("");
  const [shareMode, setShareMode] = useState<"export" | "import">("export");
  const [syncState, setSyncState] = useState<"guest" | "synced">("guest");
  const [session, setSession] = useState(0);

  const demoRef = useRef<HTMLDivElement>(null);
  const demoActions: Record<GuideScene, GuideCursorAction[]> = {
    search: [
      { target: "form input", activate: () => setQuery("EL105"), pause: 650 },
      { target: "form button[type='submit']", pause: 2200 },
      { target: "[data-guide-action='course'] article button", pause: 1800 },
    ],
    plan: [
      ...(!compact ? [{ target: "[data-guide-action='course'] article button", pause: 1800 }] : []),
      { target: "[data-guide-action='plan'] [role='group']:first-child button:nth-of-type(2)", pause: 1800 },
      { target: "[data-guide-action='plan'] [role='group']:first-child button:first-of-type", pause: 1800 },
    ],
    conflicts: [{ target: "[data-guide-action='switch'] button", pause: 2200 }],
    exemptions: [{ target: "[data-guide-action='course'] article button:last-child", pause: 2200 }],
    report: [
      { target: "[data-guide-action='status'] button", pause: 900 },
      { target: "[data-guide-action='status'] [role='option']:first-of-type", pause: 2200 },
    ],
    curriculum: [{ target: "[data-guide-action='curriculum'] tbody th button", pause: 2500 }],
    sharing: [
      { target: "[data-guide-action='sharing'] [role='tab']:last-child", pause: 1800 },
      { target: "[data-guide-action='sharing'] button[type='submit']", pause: 2200 },
    ],
    exports: [{ target: "[data-guide-action='exports'] button", pause: 2200 }],
    account: [{ target: "[data-guide-action='saving']", click: false, activate: () => setSyncState("synced"), pause: 2200 }],
    settings: [
      { target: "[data-guide-action='settings'] > div:last-of-type button", pause: 900 },
      { target: "[data-guide-action='settings'] [role='option']:last-of-type", pause: 2200 },
    ],
  };
  const cursor = useGuideCursor(demoRef, demoActions[scene]);
  const playing = cursor.playing;

  const reset = () => {
    cursor.stop(); setAdded(compact && scene === "plan"); setAddedYear(1); setExempted(false); setResolved(false);
    setStatus("planned"); setYear(1); setTerm(1); setAcademicYear(2569); setQuery("EL105");
    setSearched(false); setNotice(""); setLayout("classic"); setCampus("all");
    setShareMode("export"); setSyncState("guest");
    setSession((current) => current + 1);
  };
  const interact = () => { if (!cursor.isActing.current) cursor.stop(); setNotice(""); };
  const second = resolved ? { ...secondCourse, section: "910002", studyTime: "WED 13:00-16:00" } : secondCourse;
  const courses = scene === "conflicts" ? [guideCourse, second]
    : scene === "settings" || (scene === "exports" && year === 1 && term === 1)
      || (added && year === addedYear && term === 1) ? [guideCourse] : [];
  const conflicts = findConflicts(courses);
  const credits = courses.reduce((sum, course) => sum + Number(course.credits), 0);
  const controls = <div className={styles.planControls} data-guide-action="plan">
    <PlannerPlanControls activePlanTerm={term} activePlanYear={year} language={language}
      selectPlanTerm={(value) => { interact(); setTerm(value); }}
      setActivePlanYear={(value) => { interact(); setYear(value); }} />
  </div>;
  const totals = (all: number, termTotal = credits, yearTotal = added && year === addedYear ? 3 : 0) =>
    <div className={styles.credits}><PlannerCredits allCredits={all} language={language} termCredits={termTotal} yearCredits={yearTotal} /></div>;
  const table = <figure className={styles.table}>
    <figcaption>{th ? "ส่วนหนึ่งของตาราง · จันทร์ / พุธ" : "Timetable excerpt · Mon / Wed"}<span>{th ? "เลื่อนแนวนอนเพื่อดูเวลา →" : "Scroll for more hours →"}</span></figcaption>
    <PlannerTimetable conflictingCodes={new Set(conflicts.flatMap((conflict) => [conflict.first, conflict.second]))}
      courses={courses} language={language} preview timetableStyle={layout}
      onCourseClick={(course) => { interact(); setNotice(`${course.code} · ${t.section} ${course.section} · ${course.studyTime} · ${course.credits} ${t.credit}`); }} />
  </figure>;
  const card = <div className={styles.courseCard} data-guide-action="course">
    <PlannerCourseResult course={guideCourse} isExempted={exempted} isSelected={added} language={language}
      onAdd={() => {
        interact();
        if (term !== 1) { setNotice(th ? "วิชาตัวอย่างนี้เปิดภาค 1 เลือกภาค 1 ก่อนเพิ่มวิชา" : "This sample course is offered in Term 1. Open Term 1 before adding it."); return; }
        setAdded(true); setExempted(false); setAddedYear(year);
        if (scene === "search") setNotice(th ? "เพิ่ม EL105 ลงแผนตัวอย่างแล้ว · 3 หน่วยกิต" : "EL105 added to the sample plan · 3 credits.");
      }}
      onExempt={() => { interact(); setExempted(true); setAdded(false); setNotice(th ? "ยกเว้น EL105 แล้ว หน่วยกิตนับรวมทุกปีโดยไม่ลงตารางเรียน" : "EL105 is exempted. Its credits count in All years without a class meeting."); }} />
  </div>;
  const sampleMatches = term === 1 && academicYear === 2569
    && ["el105", "english for communication", "ภาษาอังกฤษเพื่อการสื่อสาร", "910001"].some((value) => value.includes(query.trim().toLowerCase()));

  return <div className={styles.demo} data-compact={compact} data-playing={playing} data-guide-scene={scene} ref={demoRef}
    onPointerDownCapture={(event) => { if (!(event.target as HTMLElement).closest("[data-guide-playback]")) cursor.stop(); }} onKeyDownCapture={(event) => { if (!(event.target as HTMLElement).closest("[data-guide-playback]")) cursor.stop(); }}>
    <header className={styles.demoHeader}>
      <div><span className={styles.eyebrow}>{th ? "ดูตัวอย่าง" : "VIEW EXAMPLE"}</span>{!compact && <p>{tasks[language][scene]}</p>}</div>
      <div className={styles.demoActions}>
        <button aria-label={playing ? th ? "หยุดการสาธิต" : "Stop demonstration" : th ? "ดูวิธีทำในตัวอย่าง" : "Show me how"} data-guide-playback
          onClick={() => { if (playing) cursor.stop(); else { reset(); cursor.start(); } }} type="button">{playing ? <Square aria-hidden="true" size={13} /> : <Play aria-hidden="true" size={15} />}<span>{playing ? th ? "หยุดสาธิต" : "Stop demo" : th ? "ตัวอย่าง" : "Show me"}</span></button>
        <button aria-label={th ? "เริ่มตัวอย่างใหม่" : "Reset example"} onClick={reset} title={th ? "เริ่มใหม่" : "Reset"} type="button"><RotateCcw aria-hidden="true" size={16} /></button>
      </div>
    </header>
    <div className={styles.interface} key={session}>
      {scene === "search" && <>
        {!searched ? <form className={planner.searchForm} data-guide-focus onSubmit={(event) => { event.preventDefault(); interact(); setSearched(true); }}>
          <PlannerSearchFields inputProps={{ value: query, onChange: (event) => { interact(); setQuery(event.target.value); }, "aria-label": th ? "ค้นหาในตัวอย่าง" : "Example course search" }}
            language={language} onSemesterChange={(value) => { interact(); setTerm(value); }} onYearChange={(value) => { interact(); setAcademicYear(value); }} semester={term} year={academicYear} />
          <PlannerSearchButton disabled={query.trim().length < 2} language={language} />
        </form> : <div>
          <div className={styles.resultHeading}><span role="status">{compact ? th ? "ผลค้นหาตัวอย่าง" : "Sample search results" : t.results} · {sampleMatches ? 1 : 0}</span><button onClick={() => { interact(); setSearched(false); }} type="button">{th ? "แก้คำค้น" : "Edit search"}</button></div>
          {sampleMatches ? card : <div className={planner.emptyResults}><Search aria-hidden="true" size={24} /><strong>{t.noResults}</strong><span>{th ? "ตัวอย่างนี้ใช้ EL105 ปี 2569 ภาค 1" : "This example uses EL105, academic year 2569, Term 1."}</span></div>}
        </div>}
      </>}
      {scene === "plan" && <>
        {controls}{totals(added || exempted ? 3 : 0)}
        {!compact && (added ? courses.length ? table : <PlannerEmptySchedule language={language} /> : card)}
        {added && <p className={styles.explanation} role="status">{th ? `EL105 อยู่ในปี ${addedYear} ภาค 1 · การสลับแท็บไม่ได้ลบวิชา` : `EL105 belongs to Year ${addedYear}, Term 1. Switching tabs keeps the course there.`}</p>}
      </>}
      {scene === "conflicts" && <>
        <PlannerStatus conflictCount={conflicts.length} courseCount={2} language={language} />
        {!compact && table}
        <section className={planner.recommendationBox} data-guide-action="switch">
          <div className={planner.recommendationList}><article><div><strong>TU100</strong><span>{t.section} 910001 → 910002</span><small>WED 13:00–16:00</small></div>
            <button disabled={resolved} onClick={() => { interact(); setResolved(true); }} type="button">{resolved && <Check aria-hidden="true" size={14} />}{t.switchToSection} 910002</button>
          </article></div>
        </section>
      </>}
      {scene === "exemptions" && <>{card}{totals(added || exempted ? 3 : 0, added ? 3 : 0, added ? 3 : 0)}<p className={styles.explanation}>{th ? "วิชายกเว้นเพิ่มหน่วยกิตทุกปี แต่ไม่เพิ่มหน่วยกิตภาคหรือชั้นปี" : "An exemption changes All years; it does not add credits to a study year or term."}</p></>}
      {scene === "report" && <div className={`${report.graduationPanel} ${styles.reportExample}`}>
        <ul className={report.courseAuditList} data-guide-action="status"><CourseProgressRow popupLayer="inline" language={language}
          onStatusChange={(_, value) => {
            interact(); setStatus(value);
            const label = value === "completed" ? th ? "เรียนจบแล้ว" : "Completed" : value === "in-progress" ? th ? "กำลังเรียน" : "In progress" : th ? "อยู่ในแผน" : "In your plan";
            setNotice(th ? `EL105 เปลี่ยนเป็น ${label} · ดู 3 หน่วยกิตในสถานะที่เลือกด้านบน` : `EL105 changed to ${label}. See its 3 credits under the selected status above.`);
          }}
          record={{ course: guideCourse, code: "EL105", credits: 3, status, source: "plan", requirementIds: [], groupIds: [], primaryGroupId: "general", groupPath: [] }}
          saving={false} savingAny={false} curriculumCategory={th ? "วิชาศึกษาทั่วไป" : "General education"} /></ul>
        <div className={styles.reportSummary}><GraduationCreditSummary animated language={language} progress={{ totalCredits: 146, completedCredits: status === "completed" ? 3 : 0, inProgressCredits: status === "in-progress" ? 3 : 0, plannedCredits: status === "planned" ? 3 : 0, remainingCredits: 143, completionPercentage: status === "completed" ? 2.1 : 0 }} /></div>
      </div>}
      {scene === "curriculum" && data && <div className={styles.curriculum} data-guide-action="curriculum">
        <p className={styles.explanation}>{th ? "ตัวอย่างหมวดวิชาศึกษาทั่วไปจากหลักสูตรวิศวกรรมศาสตร์" : "General education example from an engineering curriculum."}</p>
        <CurriculumChecklist groups={data.groups.slice(0, 1)} key={session} language={language}
          onFindCourses={() => setNotice(th ? "ในรายงาน เปิดแท็บวิชาที่ยังต้องเพิ่มเพื่อดูวิชาและหน่วยกิตที่ยังขาด" : "In your report, open What to take next for missing courses and credits.")}
          renderCourse={(record) => <CourseProgressRow key={record.code} language={language} onStatusChange={() => {}} popupLayer="inline" record={record} saving={false} savingAny />}
          sourceHref={data.sourceHref} />
      </div>}
      {scene === "sharing" && <div className={styles.shareExample} data-guide-action="sharing">
        <ScheduleSeedModal courses={[guideCourse]} exemptedCourses={[]} initialMode={shareMode} initialSeed={createScheduleSeed([guideCourse])}
          inline isOpen key={`${shareMode}-${session}`} language={language} onClose={() => {}} onImport={() => {}}
          onReview={() => setNotice(th ? "อ่าน Seed ตัวอย่างได้แล้ว · ในหน้าจัดตาราง ระบบจะเปิดหน้าตรวจวิชา เวลาเรียน และวิธีรวมแผนก่อนยืนยัน" : "Sample Seed read successfully. In the planner, this opens a review of courses, times, and merge options before you confirm.")} />
      </div>}
      {scene === "exports" && <>
        {controls}
        <div className={`${planner.scheduleActions} ${styles.exportActions}`} data-guide-action="exports"><PlannerExportActions disabled={!courses.length} language={language}
          onExportCalendar={() => setNotice(th ? "ปฏิทิน .ics: ระบุวันเริ่มและสิ้นสุดการเรียน เพื่อสร้างรายการเรียนซ้ำรายสัปดาห์ ไม่รวมเวลาสอบ" : "Calendar (.ics): provide teaching start and end dates for weekly class events. Exam dates are not included.")}
          onExportImage={() => setNotice(th ? "รูปภาพ: ตารางเรียนของชั้นปีและภาคที่เปิดอยู่ เหมาะสำหรับเก็บในโทรศัพท์หรือส่งให้เพื่อน" : "Image: the timetable for the open study year and term, ready to save on your phone or share.")}
          onExportPdf={() => setNotice(th ? "PDF: ตารางของภาคที่เปิดอยู่ สำหรับบันทึกหรือพิมพ์ รายงานหลักสูตรมีปุ่มพิมพ์แยกในรายงานการเรียน" : "PDF: the open term's timetable for saving or printing. The curriculum report has its own print action in Study progress.")} /></div>
        {courses.length ? table : <PlannerEmptySchedule language={language} />}
      </>}
      {scene === "account" && <>
        <div className={planner.scheduleHeading}><div><div><h2>{t.schedule}</h2><p>{t.fourYearPlan} · {t.yearShort} 1 · {t.termShort} 1</p>
          <span className={planner.saveState} data-guide-action="saving"><Check aria-hidden="true" size={14} />{syncState === "guest" ? t.saved : t.cloudSaved}</span>
        </div></div></div>
        {totals(3, 3, 3)}
        <p className={styles.explanation}>{th ? "แผนผู้เยี่ยมชมกับแผนบัญชีแยกกัน ใช้ Seed ย้ายแผนเมื่อเข้าสู่ระบบ" : "Guest and account plans are separate. Use a Seed to move a guest plan after signing in."}</p>
      </>}
      {scene === "settings" && <>
        <section aria-label={th ? "ตัวอย่างการตั้งค่า" : "Example settings"} className={planner.authSettings} data-guide-action="settings">
          <AccountDisplaySettings campusId={campus} language={language} onCampusChange={(value) => { interact(); setCampus(value); }}
            onTimetableChange={(value) => { interact(); setLayout(value); }} popupLayer="inline" timetableStyle={layout} />
        </section>{table}
      </>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
    </div>
    <footer className={styles.caption}>{th ? "ตัวอย่าง" : "Example"}</footer>
    <GuideCursor position={cursor.position} />
  </div>;
}
