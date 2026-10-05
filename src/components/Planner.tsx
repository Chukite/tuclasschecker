"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  CircleHelp,
  Clock3,
  Download,
  Filter,
  FileInput,
  GraduationCap,
  Heart,
  KeyRound,
  Languages,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Plus,
  Printer,
  Redo2,
  Repeat2,
  Search,
  Trash2,
  Undo2,
  X,
  Radio,
} from "lucide-react";
import AuthMenu from "@/components/AuthMenu";
import AcknowledgementModal from "@/components/AcknowledgementModal";
import CustomSelect from "@/components/CustomSelect";
import FeedbackModal from "@/components/FeedbackModal";
import HowToModal from "@/components/HowToModal";
import { NotificationBanners, NotificationCenter, usePublicNotifications } from "@/components/PublicNotifications";
import { ScheduleSkeleton } from "@/components/PlannerSkeleton";
import ScheduleSeedModal from "@/components/ScheduleSeedModal";
import ThemeToggle from "@/components/ThemeToggle";
import { DonorShoutouts } from "@/components/SupporterFeedback";
import {
  DEFAULT_TIMETABLE_STYLE,
  createUserJwt,
  getCurrentUser,
  loadCloudSchedule,
  readCampusPreference,
  readLiquidGlassPreference,
  readRealtimeSyncPreference,
  readTimetableStyle,
  saveCloudSchedule,
  subscribeScheduleRealtime,
  type AuthUser,
  type TimetableStyle,
} from "@/lib/appwrite";
import { CAMPUSES, type CampusFilter, type CampusId } from "@/lib/campus";
import { createICalendar } from "@/lib/ical";
import { courseNeedsQuotaCheck, findConflicts, parseExams, parseMeetings } from "@/lib/schedule";
import {
  parsePlanTerm,
  parsePlanYear,
  readLocalSchedule,
  restoreCourses,
  scopedStorageKey,
  setActiveLocalOwner,
  writeLocalSchedule,
} from "@/lib/schedule-storage";
import type { Course, Language, PlannedCourse } from "@/lib/types";
import styles from "./Planner.module.css";

const COURSE_COLORS = ["#A61D3F", "#165D73", "#6C4B93", "#B66416", "#297052", "#91545F", "#3F5F9A"];
const DAYS_TH = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"];
const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const START_MINUTES = 7 * 60;
const END_MINUTES = 23 * 60;
const MAX_TERM_CREDITS = 22;
const SUGGESTION_MIN_LENGTH = 4;
const CLOUD_SAVE_DEBOUNCE_MS = 2_500;
const HISTORY_LIMIT = 20;
const HOW_TO_STORAGE_KEY = "tu-class-check-hide-how-to";

type CourseSuggestion = Pick<Course, "id" | "academicYear" | "semester" | "code" | "nameTh" | "nameEn" | "section" | "studyTime">;
const LIQUID_GLASS_STORAGE_KEY = "tu-class-check-liquid-glass";
const ACKNOWLEDGEMENT_STORAGE_PREFIX = "tu-class-check-acknowledged";
const TIMELINE_HOURS = (END_MINUTES - START_MINUTES) / 60;
const TIMETABLE_START_MINUTES = 8 * 60;
const TIMETABLE_END_MINUTES = 21 * 60 + 30;
const TIMETABLE_PERIOD_MINUTES = 90;

function redirectIfMaintenance(response: Response) {
  if (response.status !== 503 || response.headers.get("X-TUCC-Maintenance") !== "1") return false;
  window.location.assign("/under-update");
  return true;
}
// TU periods run back-to-back in 90-minute blocks from 08:00 until 21:30. Each column is
// labelled with its period's time range; the boundaries between periods carry the grid lines.
const TIMETABLE_LABELS = Array.from(
  { length: (TIMETABLE_END_MINUTES - TIMETABLE_START_MINUTES) / TIMETABLE_PERIOD_MINUTES },
  (_, index) => TIMETABLE_START_MINUTES + index * TIMETABLE_PERIOD_MINUTES,
);
const TIMETABLE_BOUNDARIES = [...TIMETABLE_LABELS, TIMETABLE_END_MINUTES];
// The classic grid is one column per hour across the whole 07:00-23:00 span, so
// it shows every class the planner can hold. The period grid trades that reach
// for columns that line up with how TU actually schedules classes.
const CLASSIC_HOURS = Array.from({ length: TIMELINE_HOURS }, (_, index) => index + START_MINUTES / 60);
const START_TIME_OPTIONS = Array.from({ length: TIMELINE_HOURS }, (_, index) => START_MINUTES + index * 60);
const END_TIME_OPTIONS = Array.from({ length: TIMELINE_HOURS }, (_, index) => START_MINUTES + (index + 1) * 60);

function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:00`;
}

function formatTimelineTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function timetablePosition(minutes: number) {
  return ((minutes - TIMETABLE_START_MINUTES) / (TIMETABLE_END_MINUTES - TIMETABLE_START_MINUTES)) * 100;
}

function classicPosition(minutes: number) {
  return ((minutes - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100;
}

function sectionProgramLabel(course: Pick<Course, "levelName">, language: Language) {
  const level = course.levelName?.toLowerCase() || "";
  if (level.includes("siit")) return "SIIT";
  if (level.includes("พิเศษ") || level.includes("special")) return language === "th" ? "โครงการพิเศษ" : "Special";
  if (level.includes("ปกติ") || level.includes("regular")) return language === "th" ? "โครงการปกติ" : "Regular";
  return "";
}

function courseName(course: Pick<Course, "nameTh" | "nameEn">, language: Language) {
  return (language === "th" ? course.nameTh : course.nameEn) || course.nameTh || course.nameEn || "";
}

function courseSectionKey(course: Pick<Course, "code" | "academicYear" | "semester">) {
  return `${course.code}:${course.academicYear}:${course.semester}`;
}

function isSectionQuery(value: string) {
  return /^\d+$/.test(value.trim());
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

function plannedCourseKey(course: PlannedCourse) {
  return `${course.planYear}:${course.planTerm}:${course.code}`;
}

function cloudScheduleSignature(
  courses: PlannedCourse[],
  activePlanYear: PlannedCourse["planYear"],
  activePlanTerm: PlannedCourse["planTerm"],
  language: Language,
) {
  return JSON.stringify([courses, activePlanYear, activePlanTerm, language]);
}

function localOwnerKey(userId?: string) {
  return userId ? `user:${userId}` : "guest";
}

// One undo step. The active year and term ride along with the courses so that
// undoing an edit also returns the planner to the term the edit was made in.
type ScheduleSnapshot = {
  courses: PlannedCourse[];
  planYear: PlannedCourse["planYear"];
  planTerm: PlannedCourse["planTerm"];
};

function snapshotSignature(snapshot: ScheduleSnapshot) {
  return JSON.stringify([snapshot.courses, snapshot.planYear, snapshot.planTerm]);
}

type PlannerConfirmAction =
  | { kind: "replace"; incoming: Course; existing: PlannedCourse }
  | { kind: "duplicate"; incoming: Course; existing: PlannedCourse }
  | { kind: "remove"; course: PlannedCourse }
  | { kind: "clear" };

const copy = {
  th: {
    title: "จัดตารางให้ลงตัว\nก่อนกดลงทะเบียนจริง",
    subtitle: "ค้นหารายวิชาของธรรมศาสตร์ เลือกเซกชัน แล้วเช็กเวลาเรียนและเวลาสอบชนกันในที่เดียว",
    searchTitle: "ค้นหารายวิชา",
    searchHint: "ค้นหาด้วยรหัสวิชา ชื่อวิชา หรือรหัสกลุ่ม เช่น EL105, English หรือ 910003",
    year: "ปีการศึกษา",
    semester: "ภาคเรียน",
    courseCode: "วิชา / ชื่อวิชา / กลุ่ม",
    search: "ค้นหา",
    searching: "กำลังค้นหา",
    suggestions: "ลองค้นหา",
    suggestionTitle: "รายวิชาที่แนะนำ",
    noSuggestions: "ไม่พบรหัสวิชาที่ใกล้เคียง",
    results: "ผลการค้นหา",
    noResults: "ไม่พบรายวิชาในภาคเรียนนี้",
    noResultsHint: "ตรวจรหัสวิชาหรือเทอมใหม่อีกครั้ง หรือลองใช้ข้อมูลจากปีก่อนหน้าเพื่อวางแผนล่วงหน้า",
    previousYearResults: "ไม่พบข้อมูลในปีที่เลือก · แสดงข้อมูลจากปีการศึกษา",
    noClassTime: "ไม่มีข้อมูลเวลาเรียน",
    section: "กลุ่ม",
    changeSection: "เปลี่ยนกลุ่ม",
    chooseSection: "เลือกกลุ่มเรียน",
    seats: "ที่นั่งว่าง",
    full: "เต็ม",
    add: "เพิ่มลงตาราง",
    selected: "เลือกแล้ว",
    schedule: "ตารางของฉัน",
    fourYearPlan: "แผนการเรียน 4 ปี",
    studyYear: "ชั้นปี",
    yearShort: "ปี",
    termShort: "ภาค",
    summer: "ฤดูร้อน",
    termCredits: "ภาคนี้",
    yearCredits: "ปีนี้",
    allCredits: "รวม 4 ปี",
    saved: "บันทึกอัตโนมัติในเครื่องนี้",
    cloudSaved: "ซิงก์กับบัญชีแล้ว",
    cloudSaving: "กำลังซิงก์ตาราง",
    cloudError: "ซิงก์ไม่สำเร็จ · ตารางยังอยู่ในเครื่องนี้",
    share: "คัดลอกรายวิชา",
    copied: "คัดลอกแล้ว",
    clear: "ล้างรายวิชาภาคนี้",
    undo: "ย้อนกลับ",
    redo: "ทำซ้ำ",
    filterTitle: "กรองผลการค้นหา",
    filterDay: "วันเรียน",
    filterTime: "ช่วงเวลา",
    filterCampus: "ศูนย์การศึกษา",
    allCampuses: "ทุกศูนย์",
    filterLevel: "ระดับการศึกษา",
    allLevels: "ทุกระดับปริญญาตรี",
    filterHint: "ตัวกรองจะใช้กับผลการค้นหา",
    allDays: "ทุกวัน",
    from: "ตั้งแต่",
    to: "ถึง",
    visibleClasses: "ผลลัพธ์ที่แสดง",
    resetFilter: "ล้างตัวกรอง",
    filterEmpty: "ไม่พบวิชาในวันหรือช่วงเวลาที่เลือก",
    filterEmptyHint: "ลองล้างตัวกรองแล้วค้นหาอีกครั้ง",
    moreInfo: "ข้อมูลเพิ่มเติม",
    courseDetailTitle: "ข้อมูลรายวิชา",
    courseDetailHint: "แตะรายวิชาในตารางเพื่อดูข้อมูลทั้งหมด",
    classTimeLabel: "เวลาเรียน",
    campusLabel: "ศูนย์การศึกษา",
    creditsLabel: "หน่วยกิต",
    closeDetail: "ปิดหน้าต่างข้อมูลรายวิชา",
    done: "ปิด",
    noSections: "ยังไม่พบกลุ่มเรียนอื่นของวิชานี้",
    closeSectionPicker: "ปิดหน้าต่างเลือกกลุ่ม",
    level: "ระดับการศึกษา",
    revision: "หลักสูตร",
    instructorLabel: "ผู้สอน",
    courseDetailsLabel: "คำอธิบายรายวิชา",
    programLabel: "โครงการ",
    noteLabel: "หมายเหตุ",
    classSetLabel: "กลุ่มชุดวิชา",
    quotaLabel: "โควตา",
    reserveLabel: "ที่นั่งสำรอง",
    ready: "ตารางลงตัว",
    readyHint: "ยังไม่พบเวลาเรียนหรือเวลาสอบชนกัน",
    conflict: "พบเวลาชนกัน",
    conflictHint: "ตรวจสอบคู่รายวิชาด้านล่างก่อนลงทะเบียน",
    emptyTitle: "ภาคเรียนนี้ยังไม่มีรายวิชา",
    emptyHint: "ค้นหารหัสวิชาทางซ้าย แล้วเพิ่มลงในชั้นปีและภาคเรียนที่กำลังเปิดอยู่",
    credit: "หน่วยกิต",
    courses: "วิชา",
    selectedCourses: "รายวิชาที่เลือก",
    examPlan: "กำหนดการสอบ",
    noExam: "ยังไม่ระบุวันสอบ",
    midterm: "กลางภาค",
    final: "ปลายภาค",
    classConflict: "เวลาเรียนชนกัน",
    examConflict: "เวลาสอบชนกัน",
    remove: "นำออก",
    alreadySelectedTitle: "วิชานี้เลือกแล้ว",
    alreadySelectedHint: "คุณเลือกวิชานี้อยู่แล้ว ต้องการเลือกกลุ่มนี้อีกครั้งหรือไม่",
    alreadySelectedElsewhereHint: "วิชานี้ถูกเลือกไว้แล้วในแผนอื่น ต้องการเพิ่มวิชานี้ในแผนที่เปิดอยู่หรือไม่",
    replaceSectionHint: "ต้องการเปลี่ยนกลุ่มจาก",
    removeTitle: "ยืนยันการลบวิชา",
    removeHint: "ต้องการลบวิชานี้ออกจากตารางหรือไม่",
    clearTitle: "ยืนยันการล้างภาคเรียน",
    clearHint: "ต้องการลบวิชาทั้งหมดในภาคเรียนนี้ออกจากตารางหรือไม่",
    cancel: "ยกเลิก",
    confirmReplace: "เปลี่ยนกลุ่ม",
    confirmDuplicate: "เพิ่มในแผนนี้",
    confirmRemove: "ลบวิชา",
    confirmClear: "ล้างภาคเรียน",
    privacy: "ตารางถูกเก็บไว้เฉพาะในเบราว์เซอร์ของคุณ",
    cloudPrivacy: "ตารางส่วนตัวซิงก์กับบัญชีของคุณ",
    footer: "เครื่องมือช่วยวางแผนสำหรับนักศึกษา มธ. ไม่ได้มีส่วนเกี่ยวกับส่วนกลางของมธ. แต่อย่างใด  โปรดตรวจสอบข้อมูลกับ REG TU อีกครั้งก่อนลงทะเบียน · Credit: ชูเกียรติ ชูพร้อม",
    showMore: "แสดงเพิ่มเติม",
    showLess: "แสดงน้อยลง",
    exportImage: "บันทึกรูปภาพ",
    exportPdf: "บันทึก PDF",
    exportCalendar: "ส่งออกปฏิทิน",
    calendarTitle: "กำหนดช่วงเวลาเรียน",
    calendarHint: "กรอกวันเริ่มและวันสุดท้ายของช่วงสอน ระบบจะสร้างกิจกรรมรายสัปดาห์โดยไม่เดาวันภาคการศึกษาให้",
    calendarStart: "วันเริ่มสอน",
    calendarEnd: "วันสิ้นสุดการสอน",
    calendarTimezone: "เขตเวลา Asia/Bangkok · UTC+7",
    calendarDownload: "ดาวน์โหลดไฟล์ .ics",
    calendarCancel: "ยกเลิก",
    calendarClose: "ปิดหน้าต่างส่งออกปฏิทิน",
    calendarTerm: "ช่วงเวลานี้จะใช้กับ",
    calendarMissingDates: "กรุณาเลือกวันเริ่มและวันสิ้นสุดการสอน",
    calendarInvalidRange: "วันสิ้นสุดต้องไม่ก่อนวันเริ่มสอน",
    calendarNoMeetings: "ไม่พบเวลาเรียนที่ส่งออกได้ กรุณาตรวจสอบข้อมูลเวลาเรียนของรายวิชาในเทอมนี้",
    calendarError: "สร้างไฟล์ปฏิทินไม่สำเร็จ กรุณาตรวจสอบวันที่แล้วลองอีกครั้ง",
    shareSeed: "ส่งต่อ Seed",
    importSeed: "นำเข้า Seed",
    quotaTitle: "ตรวจสอบโควตาก่อนลงทะเบียน",
    quotaHint: "หมายเหตุของรายวิชาเหล่านี้อาจมีเงื่อนไขหรือกำหนดให้ขอโควตา กรุณาตรวจสอบและยื่นคำร้องผ่าน REG TU",
    alternativeTitle: "มีกลุ่มเรียนอื่นที่อาจแก้เวลาชน",
    alternativeHint: "ระบบเปรียบเทียบเวลาเรียนของกลุ่มอื่นแล้วพบตัวเลือกที่ลดจำนวนวิชาชนกัน",
    switchToSection: "เปลี่ยนเป็นกลุ่ม",
  },
  en: {
    title: "Build a schedule that fits before you register.",
    subtitle: "Search Thammasat courses, choose sections, and check class and exam conflicts in one place.",
    searchTitle: "Find a course",
    searchHint: "Search by course code, name, or section: EL105, English, or 910003",
    year: "Academic year",
    semester: "Semester",
    courseCode: "Course, name, or section",
    search: "Search",
    searching: "Searching",
    suggestions: "Try",
    suggestionTitle: "Suggested courses",
    noSuggestions: "No matching course codes",
    results: "Search results",
    noResults: "No courses found for this term",
    noResultsHint: "Check the course code or term, or use an earlier academic year to plan ahead.",
    previousYearResults: "No data for the selected year · Showing data from academic year",
    noClassTime: "Class time not announced",
    section: "Section",
    changeSection: "Change section",
    chooseSection: "Choose a section",
    seats: "Seats left",
    full: "Full",
    add: "Add to schedule",
    selected: "Selected",
    schedule: "My schedule",
    fourYearPlan: "Four-year study plan",
    studyYear: "Study year",
    yearShort: "Year",
    termShort: "Term",
    summer: "Summer",
    termCredits: "This term",
    yearCredits: "This year",
    allCredits: "All 4 years",
    saved: "Saved automatically on this device",
    cloudSaved: "Synced to your account",
    cloudSaving: "Syncing schedule",
    cloudError: "Sync failed · still saved on this device",
    share: "Copy course list",
    copied: "Copied",
    clear: "Clear this term",
    undo: "Undo",
    redo: "Redo",
    ready: "Schedule looks good",
    readyHint: "No class or exam conflicts found",
    conflict: "Conflicts found",
    conflictHint: "Review the course pairs below before registering",
    emptyTitle: "No courses in this term yet",
    emptyHint: "Search on the left, then add a section to the study year and term currently open.",
    credit: "credits",
    courses: "courses",
    selectedCourses: "Selected courses",
    examPlan: "Exam plan",
    noExam: "Exam date not announced",
    midterm: "Midterm",
    final: "Final",
    classConflict: "Class time overlap",
    examConflict: "Exam time overlap",
    remove: "Remove",
    alreadySelectedTitle: "Course already selected",
    alreadySelectedHint: "This course is already selected. Do you want to choose this section again?",
    alreadySelectedElsewhereHint: "This course is already selected in another plan. Add it to the plan currently open?",
    replaceSectionHint: "Change section from",
    removeTitle: "Confirm course removal",
    removeHint: "Remove this course from your schedule?",
    clearTitle: "Confirm term clear",
    clearHint: "Remove all courses from this term?",
    cancel: "Cancel",
    confirmReplace: "Change section",
    confirmDuplicate: "Add to this plan",
    confirmRemove: "Remove course",
    confirmClear: "Clear term",
    privacy: "Your schedule is stored only in this browser",
    cloudPrivacy: "Private schedule synced to your account",
    footer: "A planning tool for TU students. Always verify course data with REG TU before registration. · Credit: ชูเกียรติ ชูพร้อม",
    showMore: "Show more",
    showLess: "Show less",
    exportImage: "Export Image",
    exportPdf: "Export PDF",
    exportCalendar: "Export Calendar",
    calendarTitle: "Set the teaching period",
    calendarHint: "Choose the first and last teaching dates. Weekly events are created from these dates without guessing the academic calendar.",
    calendarStart: "Teaching starts",
    calendarEnd: "Teaching ends",
    calendarTimezone: "Asia/Bangkok timezone · UTC+7",
    calendarDownload: "Download .ics file",
    calendarCancel: "Cancel",
    calendarClose: "Close calendar export",
    calendarTerm: "These dates apply to",
    calendarMissingDates: "Choose both the teaching start and end dates.",
    calendarInvalidRange: "The teaching end date cannot be before the start date.",
    calendarNoMeetings: "No valid class meetings can be exported. Check the meeting times for this term.",
    calendarError: "The calendar file could not be created. Check the dates and try again.",
    shareSeed: "Share Seed",
    importSeed: "Import Seed",
    quotaTitle: "Check quota requirements before registration",
    quotaHint: "These course notes may contain restrictions or quota requirements. Verify them and submit any required request through REG TU.",
    alternativeTitle: "Another section may resolve the clash",
    alternativeHint: "Other section times were compared and these options reduce the number of class conflicts.",
    switchToSection: "Switch to section",
    filterTitle: "Filter search results",
    filterDay: "Class day",
    filterTime: "Time window",
    filterCampus: "Campus",
    allCampuses: "All campuses",
    filterLevel: "Education level",
    allLevels: "All Undergraduate",
    filterHint: "Filters apply to search results",
    allDays: "All days",
    from: "From",
    to: "To",
    visibleClasses: "results shown",
    resetFilter: "Reset filters",
    filterEmpty: "No classes match this day and time window.",
    filterEmptyHint: "Reset the filters to see all search results again.",
    moreInfo: "More information",
    courseDetailTitle: "Course details",
    courseDetailHint: "Tap a course in the timetable to see everything",
    classTimeLabel: "Class time",
    campusLabel: "Campus",
    creditsLabel: "Credits",
    closeDetail: "Close course details",
    done: "Close",
    noSections: "No other sections found for this course",
    closeSectionPicker: "Close section selector",
    level: "Study level",
    revision: "Curriculum",
    instructorLabel: "Instructor",
    courseDetailsLabel: "Course description",
    programLabel: "Program",
    noteLabel: "Note",
    classSetLabel: "Class set",
    quotaLabel: "Quota",
    reserveLabel: "Reserved seats",
  },
};

const DEVICE_ID_KEY = "tu-class-check:device-id";
function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "browser-device";
  try {
    let id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `device-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      window.localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return "fallback-device";
  }
}

export default function Planner() {
  const [language, setLanguage] = useState<Language>("th");
  const publicNotifications = usePublicNotifications();
  const [year, setYear] = useState(2569);
  const [activePlanYear, setActivePlanYear] = useState<1 | 2 | 3 | 4>(1);
  const [activePlanTerm, setActivePlanTerm] = useState<1 | 2 | 3>(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<Course[]>([]);
  const [resultsYear, setResultsYear] = useState<number | null>(null);
  const [courseSuggestions, setCourseSuggestions] = useState<CourseSuggestion[]>([]);
  const [selected, setSelected] = useState<PlannedCourse[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<PlannerConfirmAction | null>(null);
  const [isResultsExpanded, setIsResultsExpanded] = useState(false);
  const [sectionsByCourse, setSectionsByCourse] = useState<Record<string, Course[]>>({});
  const [sectionPickerCourse, setSectionPickerCourse] = useState<string | null>(null);
  // Keyed rather than held by object or id: switching section swaps the course
  // for a different row with a new id, and the open detail has to survive that.
  const [detailCourseKey, setDetailCourseKey] = useState<string | null>(null);
  const [isDetailPickerOpen, setIsDetailPickerOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [hasCloudLoadSettled, setHasCloudLoadSettled] = useState(false);
  const [syncState, setSyncState] = useState<"local" | "saving" | "saved" | "error">("local");
  const [showSeedModal, setShowSeedModal] = useState(false);
  const [showHowToModal, setShowHowToModal] = useState(false);
  const [showAcknowledgementModal, setShowAcknowledgementModal] = useState(false);
  const [hasResolvedAcknowledgement, setHasResolvedAcknowledgement] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [dontShowHowToAgain, setDontShowHowToAgain] = useState(false);
  const [seedModalMode, setSeedModalMode] = useState<"export" | "import">("export");
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [calendarStart, setCalendarStart] = useState("");
  const [calendarEnd, setCalendarEnd] = useState("");
  const [calendarExportError, setCalendarExportError] = useState("");
  const [campusPreference, setCampusPreference] = useState<CampusId | null>(null);
  const [liquidGlass, setLiquidGlass] = useState(false);
  const [realtimeSync, setRealtimeSync] = useState(false);
  const [realtimeNotice, setRealtimeNotice] = useState<string | null>(null);
  const [timetableStyle, setTimetableStyle] = useState<TimetableStyle>(DEFAULT_TIMETABLE_STYLE);
  const [past, setPast] = useState<ScheduleSnapshot[]>([]);
  const [future, setFuture] = useState<ScheduleSnapshot[]>([]);
  const [searchDayFilters, setSearchDayFilters] = useState<number[]>([]);
  const [searchCampusFilter, setSearchCampusFilter] = useState<CampusFilter>("all");
  const [searchLevelFilter, setSearchLevelFilter] = useState<string>("all");
  const [searchStartFilter, setSearchStartFilter] = useState(START_MINUTES);
  const [searchEndFilter, setSearchEndFilter] = useState(END_MINUTES);
  const scheduleRef = useRef<HTMLDivElement>(null);
  const cloudSaveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const cloudOwner = useRef<string | null>(null);
  const lastCloudSnapshot = useRef<string | null>(null);
  const localOwner = useRef(localOwnerKey());
  const lastLocalSnapshot = useRef<string | null>(null);
  const syncGeneration = useRef(0);
  const activeSearchController = useRef<AbortController | null>(null);
  const activeSearchId = useRef(0);
  const acknowledgementOwner = useRef<string | null>(null);
  const previousSnapshot = useRef<ScheduleSnapshot | null>(null);
  const t = copy[language];
  const semester = activePlanTerm;
  const isSectionSearch = isSectionQuery(searchTerm);
  // A signed-in user's saved campus becomes the resting value of the filter:
  // pre-selected on load and restored by "reset filters", but never enforced.
  const defaultCampusFilter: CampusFilter = campusPreference ?? "all";
  const isClassicTimetable = timetableStyle === "classic";
  const dayTimeLabel = language === "th" ? "วัน / เวลา" : "Day / time";
  const detailCourse = detailCourseKey
    ? selected.find((course) => plannedCourseKey(course) === detailCourseKey) ?? null
    : null;

  function applyLiquidGlassPreference(enabled: boolean) {
    setLiquidGlass(enabled);
    const isLightTheme = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.liquidGlass = enabled && isLightTheme ? "on" : "off";
    try {
      window.localStorage.setItem(LIQUID_GLASS_STORAGE_KEY, enabled ? "on" : "off");
    } catch { }
  }

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const guest = readLocalSchedule(undefined, true);
      const guestSignature = cloudScheduleSignature(
        guest.courses,
        guest.activePlanYear,
        guest.activePlanTerm,
        guest.language,
      );
      localOwner.current = localOwnerKey();
      lastLocalSnapshot.current = guestSignature;
      // Complete migration from the old unscoped keys in one place. This only
      // ever writes into the guest namespace.
      writeLocalSchedule(undefined, guest, guest.updatedAt || Date.now());
      setSelected(guest.courses);
      setLanguage(guest.language);
      setActivePlanYear(guest.activePlanYear);
      setActivePlanTerm(guest.activePlanTerm);
      resetHistory({
        courses: guest.courses,
        planYear: guest.activePlanYear,
        planTerm: guest.activePlanTerm,
      });
      const hasHiddenHowTo = window.localStorage.getItem(HOW_TO_STORAGE_KEY) === "true";
      setDontShowHowToAgain(hasHiddenHowTo);
      setHasLoaded(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Every schedule edit lands in these three pieces of state, whoever made it,
  // so recording history here covers all of them without wrapping each setter.
  // Undo, redo and account switches pre-set previousSnapshot to the state they
  // are about to install, which reads here as "no change" and records nothing.
  useEffect(() => {
    if (!hasLoaded) return;
    const snapshot: ScheduleSnapshot = { courses: selected, planYear: activePlanYear, planTerm: activePlanTerm };
    const previous = previousSnapshot.current;
    previousSnapshot.current = snapshot;
    if (!previous || snapshotSignature(previous) === snapshotSignature(snapshot)) return;

    setPast((current) => [...current, previous].slice(-HISTORY_LIMIT));
    setFuture([]);
  }, [selected, activePlanYear, activePlanTerm, hasLoaded]);

  useEffect(() => {
    if (!hasLoaded || isAuthLoading) return;
    const owner = user?.$id || "guest";
    if (acknowledgementOwner.current === owner) return;
    const key = `${ACKNOWLEDGEMENT_STORAGE_PREFIX}:${owner}`;
    acknowledgementOwner.current = owner;
    const frame = window.requestAnimationFrame(() => {
      if (window.localStorage.getItem(key) === "true") {
        setShowAcknowledgementModal(false);
        setShowHowToModal(!window.localStorage.getItem(HOW_TO_STORAGE_KEY));
      } else {
        setShowHowToModal(false);
        setShowAcknowledgementModal(true);
      }
      setHasResolvedAcknowledgement(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hasLoaded, isAuthLoading, user]);

  useEffect(() => {
    if (!showCalendarModal) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowCalendarModal(false);
      setCalendarExportError("");
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [showCalendarModal]);

  useEffect(() => {
    if (!detailCourseKey) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCourseDetail();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [detailCourseKey]);

  useEffect(() => () => {
    activeSearchId.current += 1;
    activeSearchController.current?.abort();
    activeSearchController.current = null;
  }, []);

  useEffect(() => {
    if (!hasLoaded) return;
    const ownerId = user?.$id;
    if (localOwner.current !== localOwnerKey(ownerId)) return;

    const signature = cloudScheduleSignature(selected, activePlanYear, activePlanTerm, language);
    if (signature === lastLocalSnapshot.current) return;

    // Local storage is the durable first layer. This effect is intentionally
    // independent of cloud readiness and runs before the cloud-save effect.
    writeLocalSchedule(ownerId, {
      courses: selected,
      activePlanYear,
      activePlanTerm,
      language,
    });
    lastLocalSnapshot.current = signature;
  }, [selected, activePlanYear, activePlanTerm, language, hasLoaded, user]);

  async function synchronizeUser(nextUser: AuthUser) {
    setHasResolvedAcknowledgement(false);
    const accountId = nextUser.$id;
    const generation = syncGeneration.current + 1;
    syncGeneration.current = generation;
    cloudOwner.current = accountId;
    lastCloudSnapshot.current = null;
    setHasCloudLoadSettled(false);
    const accountLocal = readLocalSchedule(accountId);
    const accountLocalSignature = cloudScheduleSignature(
      accountLocal.courses,
      accountLocal.activePlanYear,
      accountLocal.activePlanTerm,
      accountLocal.language,
    );
    localOwner.current = localOwnerKey(accountId);
    lastLocalSnapshot.current = accountLocalSignature;
    setActiveLocalOwner(accountId);
    setUser(nextUser);
    // Switch to this account's local namespace before waiting for Appwrite.
    // An account with no local data starts empty; guest data is never reused.
    setSelected(accountLocal.courses);
    setActivePlanYear(accountLocal.activePlanYear);
    setActivePlanTerm(accountLocal.activePlanTerm);
    setLanguage(accountLocal.language);
    resetHistory({
      courses: accountLocal.courses,
      planYear: accountLocal.activePlanYear,
      planTerm: accountLocal.activePlanTerm,
    });
    applyCampusPreference(readCampusPreference(nextUser));
    applyLiquidGlassPreference(readLiquidGlassPreference(nextUser));
    setTimetableStyle(readTimetableStyle(nextUser));
    setRealtimeSync(readRealtimeSyncPreference(nextUser));
    setSyncState("saving");

    try {
      const cloud = await loadCloudSchedule(nextUser.$id);
      if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;

      // Re-read after the request so edits made while Appwrite was loading win
      // over an older cloud copy.
      const latestLocal = readLocalSchedule(accountId);
      let nextCourses = latestLocal.courses;
      let nextPlanYear = latestLocal.activePlanYear;
      let nextPlanTerm = latestLocal.activePlanTerm;
      let nextLanguage = latestLocal.language;
      let nextPayloadExtras = latestLocal.payloadExtras;
      let shouldUpload = !cloud;

      if (cloud) {
        const cloudCourses = restoreCourses(JSON.stringify(cloud.courses));
        // An empty cache can get a newer timestamp from changing the view or
        // signing out while the cloud request is pending. It is not proof that
        // the user intentionally deleted an existing saved schedule.
        const emptyLocalWouldClearCloud = latestLocal.courses.length === 0 && cloudCourses.length > 0;
        if (cloud.updatedAt >= latestLocal.updatedAt || emptyLocalWouldClearCloud) {
          nextCourses = cloudCourses;
          nextPlanYear = parsePlanYear(cloud.activePlanYear) ?? 1;
          nextPlanTerm = parsePlanTerm(cloud.activePlanTerm) ?? 1;
          nextLanguage = cloud.language;
          nextPayloadExtras = cloud.payloadExtras;
          writeLocalSchedule(accountId, {
            courses: nextCourses,
            payloadExtras: nextPayloadExtras,
            activePlanYear: nextPlanYear,
            activePlanTerm: nextPlanTerm,
            language: nextLanguage,
          }, cloud.updatedAt);
        } else {
          // This account has newer offline data on this device. Keep it
          // private to the account and push it after the session is ready.
          shouldUpload = true;
        }
      }

      const nextSignature = cloudScheduleSignature(nextCourses, nextPlanYear, nextPlanTerm, nextLanguage);
      lastLocalSnapshot.current = nextSignature;
      setSelected(nextCourses);
      setActivePlanYear(nextPlanYear);
      setActivePlanTerm(nextPlanTerm);
      setLanguage(nextLanguage);
      resetHistory({ courses: nextCourses, planYear: nextPlanYear, planTerm: nextPlanTerm });

      if (shouldUpload) {
        if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
        const row = await saveCloudSchedule(nextUser, {
          courses: nextCourses,
          payloadExtras: nextPayloadExtras,
          activePlanYear: nextPlanYear,
          activePlanTerm: nextPlanTerm,
          language: nextLanguage,
        });
        if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
        localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(Date.parse(row.$updatedAt)));
      } else if (cloud) {
        localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(cloud.updatedAt));
      }
      lastCloudSnapshot.current = nextSignature;

      setSyncState("saved");
      setHasCloudLoadSettled(true);
    } catch (syncError) {
      if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
      console.error("Unable to sync the schedule with Appwrite:", syncError);
      // Do not immediately overwrite an unknown cloud copy after a failed
      // load. Mark the current local snapshot as the baseline; a later edit
      // changes the signature and automatically retries the cloud save.
      const latestLocal = readLocalSchedule(accountId);
      lastCloudSnapshot.current = cloudScheduleSignature(
        latestLocal.courses,
        latestLocal.activePlanYear,
        latestLocal.activePlanTerm,
        latestLocal.language,
      );
      setSyncState("error");
      setHasCloudLoadSettled(true);
    } finally {
      if (cloudOwner.current === accountId && syncGeneration.current === generation) {
        setIsAuthLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!hasLoaded) return;
    let cancelled = false;

    getCurrentUser().then((currentUser) => {
      if (cancelled) return;
      if (currentUser) return synchronizeUser(currentUser);
      setActiveLocalOwner();
      applyLiquidGlassPreference(false);
      setRealtimeSync(false);
      setIsAuthLoading(false);
    }).catch((authError) => {
      console.error("Unable to check the Appwrite session:", authError);
      if (!cancelled) {
        applyLiquidGlassPreference(false);
        setSyncState("error");
        setIsAuthLoading(false);
      }
    });

    return () => { cancelled = true; };
    // Authentication is checked once, after local state has been restored.
    // synchronizeUser intentionally captures the state from that one-time
    // bootstrap; making it a dependency would repeat account/cloud reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLoaded]);

  useEffect(() => {
    if (!hasLoaded || !user || !hasCloudLoadSettled) return;
    const snapshot = {
      courses: selected,
      activePlanYear,
      activePlanTerm,
      language,
    };
    const signature = cloudScheduleSignature(selected, activePlanYear, activePlanTerm, language);
    if (signature === lastCloudSnapshot.current) return;

    const timer = window.setTimeout(() => {
      const accountId = user.$id;
      const generation = syncGeneration.current;
      if (cloudOwner.current !== accountId) return;
      setSyncState("saving");
      cloudSaveQueue.current = cloudSaveQueue.current
        .catch(() => undefined)
        .then(() => {
          if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return null;
          return saveCloudSchedule(user, snapshot);
        })
        .then((row) => {
          if (!row || cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
          localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(Date.parse(row.$updatedAt)));
          if (cloudOwner.current === accountId) {
            lastCloudSnapshot.current = signature;
            setSyncState("saved");
          }
        })
        .catch((syncError) => {
          console.error("Unable to save the schedule to Appwrite:", syncError);
          if (cloudOwner.current === accountId && syncGeneration.current === generation) setSyncState("error");
        });
    }, CLOUD_SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [selected, activePlanYear, activePlanTerm, language, hasLoaded, user, hasCloudLoadSettled]);

    useEffect(() => {
    if (!hasLoaded || !user || !realtimeSync) return;
    const currentUserId = user.$id;
    let isCancelled = false;
    let heartbeatTimer: number | null = null;
    let unsubscribeRealtime: (() => void) | null = null;
    const deviceId = getOrCreateDeviceId();
    let activeJwt: string | null = null;

    async function initRealtime() {
      try {
        const jwtObj = await createUserJwt();
        if (isCancelled) return;
        activeJwt = jwtObj.jwt;

        const joinRes = await fetch("/api/realtime-sync/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join", deviceId, jwt: activeJwt }),
        });

        if (isCancelled) return;
        if (!joinRes.ok) {
          const errData = await joinRes.json().catch(() => ({}));
          if (errData.error === "capacity-full") {
            setRealtimeNotice(
              language === "th"
                ? "ขณะนี้มีผู้ใช้งานครบ 250 คนแล้ว ไม่สามารถเปิดซิงก์แบบเรียลไทม์ได้"
                : "Realtime sync capacity is full (250 users).",
            );
          } else if (errData.error === "device-limit") {
            setRealtimeNotice(
              language === "th"
                ? "เชื่อมต่อครบ 2 อุปกรณ์แล้วสำหรับบัญชีนี้"
                : "Maximum 2 devices connected for this account.",
            );
          }
          return;
        }

        unsubscribeRealtime = subscribeScheduleRealtime(currentUserId, (cloud) => {
          if (isCancelled) return;
          const incomingSig = cloudScheduleSignature(
            cloud.courses,
            cloud.activePlanYear,
            cloud.activePlanTerm,
            cloud.language,
          );
          if (incomingSig === lastCloudSnapshot.current) return;

          lastCloudSnapshot.current = incomingSig;
          lastLocalSnapshot.current = incomingSig;
          const accountId = currentUserId;
          writeLocalSchedule(accountId, cloud, cloud.updatedAt);
          localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(cloud.updatedAt));

          setSelected(cloud.courses);
          setActivePlanYear(cloud.activePlanYear);
          setActivePlanTerm(cloud.activePlanTerm);
          setLanguage(cloud.language);
          resetHistory({
            courses: cloud.courses,
            planYear: cloud.activePlanYear,
            planTerm: cloud.activePlanTerm,
          });
          setSyncState("saved");
          setRealtimeNotice(
            language === "th"
              ? "ตารางอัปเดตแบบเรียลไทม์แล้ว"
              : "Schedule updated in realtime",
          );
        });

        heartbeatTimer = window.setInterval(async () => {
          if (isCancelled || !activeJwt) return;
          try {
            await fetch("/api/realtime-sync/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "heartbeat", deviceId, jwt: activeJwt }),
            });
          } catch {}
        }, 20_000);
      } catch (err) {
        console.warn("Unable to start realtime sync:", err);
      }
    }

    const onBeforeUnload = () => {
      if (activeJwt) {
        try {
          fetch("/api/realtime-sync/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "leave", deviceId, jwt: activeJwt }),
            keepalive: true,
          });
        } catch {}
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    void initRealtime();

    return () => {
      isCancelled = true;
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
      if (unsubscribeRealtime) unsubscribeRealtime();
      if (activeJwt) {
        fetch("/api/realtime-sync/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "leave", deviceId, jwt: activeJwt }),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [hasLoaded, user, realtimeSync, language]);

  useEffect(() => {
    if (!realtimeNotice) return;
    const timer = window.setTimeout(() => setRealtimeNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [realtimeNotice]);

  useEffect(() => {
    const code = searchTerm.trim().toUpperCase();
    const searchBySection = isSectionQuery(code);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (!showSuggestions || code.length < SUGGESTION_MIN_LENGTH) {
        setCourseSuggestions([]);
        setIsSuggesting(false);
        return;
      }
      setIsSuggesting(true);
      try {
        const response = await fetch(`/api/courses?q=${encodeURIComponent(code)}&year=${year}&semester=${semester}&suggest=1`, { signal: controller.signal });
        if (redirectIfMaintenance(response)) return;
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Suggestion search failed");
        const courses = (payload.courses || []) as CourseSuggestion[];
        const unique = Array.from(new Map(courses.map((course) => [searchBySection ? course.id : course.code, course])).values()).slice(0, 3);
        setCourseSuggestions(unique);
      } catch (suggestionError) {
        if (!(suggestionError instanceof DOMException && suggestionError.name === "AbortError")) setCourseSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setIsSuggesting(false);
      }
    }, !showSuggestions || code.length < SUGGESTION_MIN_LENGTH ? 0 : 520);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, year, semester, showSuggestions]);

  const activeCourses = useMemo(
    () => selected.filter((course) => course.planYear === activePlanYear && course.planTerm === activePlanTerm),
    [selected, activePlanYear, activePlanTerm],
  );

  useEffect(() => {
    const coursesToLoad = activeCourses.filter((course) => sectionsByCourse[courseSectionKey(course)] === undefined);
    if (coursesToLoad.length === 0) return;

    const controller = new AbortController();
    Promise.all(coursesToLoad.map(async (course) => {
      const response = await fetch(
        `/api/courses?q=${encodeURIComponent(course.code)}&year=${course.academicYear}&semester=${course.semester}`,
        { signal: controller.signal },
      );
      if (redirectIfMaintenance(response)) return [courseSectionKey(course), []] as const;
      if (!response.ok) return [courseSectionKey(course), []] as const;
      const payload = await response.json();
      const sections = ((payload.courses || []) as Course[]).filter((item) => (
        item.code === course.code
        && item.academicYear === course.academicYear
        && item.semester === course.semester
      ));
      return [courseSectionKey(course), sections] as const;
    })).then((entries) => {
      if (controller.signal.aborted) return;
      setSectionsByCourse((current) => ({ ...current, ...Object.fromEntries(entries) }));
    }).catch((sectionError) => {
      if (!(sectionError instanceof DOMException && sectionError.name === "AbortError")) {
        console.error("Failed to load course sections:", sectionError);
      }
    });

    return () => controller.abort();
  }, [activeCourses, sectionsByCourse]);

  const meetings = useMemo(() => activeCourses.flatMap(parseMeetings), [activeCourses]);
  const hasSearchFilter = searchCampusFilter !== "all" || searchDayFilters.length > 0 || searchStartFilter !== START_MINUTES || searchEndFilter !== END_MINUTES || searchLevelFilter !== "all";
  // Sitting on the saved campus is the resting state, not something to reset.
  const canResetSearchFilter = searchCampusFilter !== defaultCampusFilter || searchDayFilters.length > 0 || searchStartFilter !== START_MINUTES || searchEndFilter !== END_MINUTES || searchLevelFilter !== "all";
  const filteredResults = useMemo(() => {
    if (!hasSearchFilter) return results;
    return results.filter((course) => (
      (searchLevelFilter === "all" || course.levelName === searchLevelFilter)
      && (
        parseMeetings(course).some((meeting) => (
          (searchCampusFilter === "all" || course.campusId === searchCampusFilter)
          &&
          (searchDayFilters.length === 0 || searchDayFilters.includes(meeting.day))
          && meeting.start >= searchStartFilter
          && meeting.end <= searchEndFilter
        )) || (
          parseMeetings(course).length === 0
          && (searchCampusFilter === "all" || course.campusId === searchCampusFilter)
          && searchDayFilters.length === 0
          && searchStartFilter === START_MINUTES
          && searchEndFilter === END_MINUTES
        )
      )
    ));
  }, [results, hasSearchFilter, searchCampusFilter, searchDayFilters, searchStartFilter, searchEndFilter, searchLevelFilter]);
  const exams = useMemo(() => activeCourses.flatMap(parseExams), [activeCourses]);
  const conflicts = useMemo(() => findConflicts(activeCourses), [activeCourses]);
  const quotaCourses = useMemo(() => activeCourses.filter(courseNeedsQuotaCheck), [activeCourses]);
  const sectionRecommendations = useMemo(() => {
    const classConflicts = conflicts.filter((conflict) => conflict.kind === "class");
    if (classConflicts.length === 0) return [];
    const conflictingCourseCodes = new Set(classConflicts.flatMap((conflict) => [conflict.first, conflict.second]));

    return activeCourses.flatMap((course) => {
      if (!conflictingCourseCodes.has(course.code)) return [];
      const sections = sectionsByCourse[courseSectionKey(course)] || [];
      const alternatives = sections
        .filter((section) => (
          section.id !== course.id
          && section.studyTime !== course.studyTime
          && parseMeetings(section).length > 0
          && (section.capacity === 0 || section.available > 0)
        ))
        .map((section) => {
          const candidateCourses = activeCourses.map((activeCourse) => (
            activeCourse.id === course.id
              ? { ...section, planYear: course.planYear, planTerm: course.planTerm }
              : activeCourse
          ));
          const remainingConflicts = findConflicts(candidateCourses).filter((conflict) => conflict.kind === "class").length;
          return { section, remainingConflicts };
        })
        .filter((candidate) => candidate.remainingConflicts < classConflicts.length)
        .sort((first, second) => first.remainingConflicts - second.remainingConflicts || second.section.available - first.section.available);

      return alternatives[0] ? [{
        course,
        section: alternatives[0].section,
        removedConflicts: classConflicts.length - alternatives[0].remainingConflicts,
      }] : [];
    });
  }, [activeCourses, conflicts, sectionsByCourse]);
  const termCredits = activeCourses.reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  const yearCredits = selected.filter((course) => course.planYear === activePlanYear).reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  const allCredits = selected.reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  const conflictingCodes = new Set(conflicts.flatMap((item) => [item.first, item.second]));

  function applyCampusPreference(nextCampusId: CampusId | null) {
    setCampusPreference(nextCampusId);
    setSearchCampusFilter(nextCampusId ?? "all");
  }

  function resetSearchFilter() {
    setSearchCampusFilter(defaultCampusFilter);
    setSearchLevelFilter("all");
    setSearchDayFilters([]);
    setSearchStartFilter(START_MINUTES);
    setSearchEndFilter(END_MINUTES);
  }

  function updateSearchStart(nextStart: number) {
    const boundedStart = Math.min(END_MINUTES - 60, Math.max(START_MINUTES, nextStart));
    setSearchStartFilter(boundedStart);
    if (boundedStart >= searchEndFilter) setSearchEndFilter(boundedStart + 60);
  }

  function updateSearchEnd(nextEnd: number) {
    const boundedEnd = Math.max(START_MINUTES + 60, Math.min(END_MINUTES, nextEnd));
    setSearchEndFilter(boundedEnd);
    if (boundedEnd <= searchStartFilter) setSearchStartFilter(boundedEnd - 60);
  }

  function toggleSearchDay(day: number) {
    setSearchDayFilters((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day]);
  }

  async function runSearch(
    code = searchTerm,
    section?: string,
    campusFilter: CampusFilter = searchCampusFilter,
  ) {
    const cleanCode = code.trim().toUpperCase();
    if (cleanCode.length < 2) return;
    activeSearchController.current?.abort();
    const searchController = new AbortController();
    const searchId = activeSearchId.current + 1;
    activeSearchId.current = searchId;
    activeSearchController.current = searchController;
    const isCurrentSearch = () => (
      activeSearchId.current === searchId
      && activeSearchController.current === searchController
      && !searchController.signal.aborted
    );
    const requireCurrentSearch = () => {
      if (!isCurrentSearch()) {
        const cancelledError = new Error("Search cancelled");
        cancelledError.name = "AbortError";
        throw cancelledError;
      }
    };

    setSearchTerm(cleanCode);
    setIsSearching(true);
    setError("");
    setHasSearched(true);
    setShowSuggestions(false);
    setIsResultsExpanded(false);
    setResultsYear(null);
    try {
      const searchYear = async (academicYear: number) => {
        const sectionQuery = section ? `&section=${encodeURIComponent(section)}` : "";
        const campusQuery = campusFilter === "all" ? "" : `&campusId=${campusFilter}`;
        const response = await fetch(
          `/api/courses?q=${encodeURIComponent(cleanCode)}&year=${academicYear}&semester=${semester}${campusQuery}${sectionQuery}`,
          { signal: searchController.signal },
        );
        if (redirectIfMaintenance(response)) throw new Error("Service under maintenance");
        requireCurrentSearch();
        const payload = await response.json();
        requireCurrentSearch();
        if (!response.ok) throw new Error(payload.error || "Search failed");
        const courses = (payload.courses || []) as Course[];
        if (!section && courses.length > 0 && courses.every((course) => course.code === cleanCode)) {
          const sample = courses[0];
          setSectionsByCourse((current) => ({
            ...current,
            [courseSectionKey(sample)]: courses,
          }));
        }
        return courses;
      };

      const currentYearResults = await searchYear(year);
      requireCurrentSearch();
      if (currentYearResults.length > 0) {
        setResults(currentYearResults);
        setResultsYear(null);
      } else {
        const earlierYears = [2568, 2567].filter((academicYear) => academicYear < year);
        let fallbackResults: Course[] = [];
        let fallbackYear: number | null = null;

        for (const academicYear of earlierYears) {
          requireCurrentSearch();
          const previousYearResults = await searchYear(academicYear);
          if (previousYearResults.length > 0) {
            fallbackResults = previousYearResults;
            fallbackYear = academicYear;
            break;
          }
        }

        requireCurrentSearch();
        setResults(fallbackResults);
        setResultsYear(fallbackYear);
      }
    } catch (searchError) {
      if (isCurrentSearch() && !isAbortError(searchError)) {
        setResults([]);
        setResultsYear(null);
        setError(searchError instanceof Error ? searchError.message : "Search failed");
      }
    } finally {
      if (isCurrentSearch()) {
        activeSearchController.current = null;
        setIsSearching(false);
      }
    }
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    runSearch();
  }

  function addCourse(course: Course) {
    if (course.semester !== activePlanTerm) {
      setError(language === "th" ? "รายวิชานี้อยู่คนละภาคเรียนกับแผนการเรียนที่เลือก" : "This course belongs to a different term from the current study plan.");
      return;
    }
    const filteredActive = activeCourses.filter((item) => item.code !== course.code);
    const newCredits = filteredActive.reduce((sum, item) => sum + (Number.parseFloat(item.credits) || 0), 0) + (Number.parseFloat(course.credits) || 0);

    if (newCredits > MAX_TERM_CREDITS) {
      setShowLimitModal(true);
      return;
    }

    const plannedCourse: PlannedCourse = { ...course, planYear: activePlanYear, planTerm: activePlanTerm };
    setSelected((current) => [
      ...current.filter((item) => !(item.code === course.code && item.planYear === activePlanYear && item.planTerm === activePlanTerm)),
      plannedCourse,
    ]);
  }

  function requestAddCourse(course: Course) {
    const existing = selected.find((item) => item.code === course.code);
    if (existing) {
      const isSamePlan = existing.planYear === activePlanYear && existing.planTerm === activePlanTerm;
      setPendingConfirmAction({ kind: isSamePlan ? "replace" : "duplicate", incoming: course, existing });
      return;
    }
    addCourse(course);
  }

  function confirmPendingAction() {
    if (!pendingConfirmAction) return;

    if (pendingConfirmAction.kind === "replace" || pendingConfirmAction.kind === "duplicate") {
      addCourse(pendingConfirmAction.incoming);
    } else if (pendingConfirmAction.kind === "remove") {
      const { course } = pendingConfirmAction;
      setSelected((current) => current.filter((item) => !(
        item.id === course.id
        && item.planYear === course.planYear
        && item.planTerm === course.planTerm
      )));
    } else {
      setSelected((current) => current.filter((course) => course.planYear !== activePlanYear || course.planTerm !== activePlanTerm));
    }

    setPendingConfirmAction(null);
  }

  function openCourseDetail(course: PlannedCourse) {
    setDetailCourseKey(plannedCourseKey(course));
    setIsDetailPickerOpen(false);
  }

  function closeCourseDetail() {
    setDetailCourseKey(null);
    setIsDetailPickerOpen(false);
  }

  function applySnapshot(snapshot: ScheduleSnapshot) {
    previousSnapshot.current = snapshot;
    setSelected(snapshot.courses);
    setActivePlanYear(snapshot.planYear);
    setActivePlanTerm(snapshot.planTerm);
  }

  // Loading another owner's schedule is not an edit anyone should be able to
  // undo their way back across, so the stacks start over from that state.
  function resetHistory(snapshot: ScheduleSnapshot) {
    previousSnapshot.current = snapshot;
    setPast([]);
    setFuture([]);
  }

  function undo() {
    const restored = past[past.length - 1];
    if (!restored) return;
    setPast((current) => current.slice(0, -1));
    setFuture((current) => [
      { courses: selected, planYear: activePlanYear, planTerm: activePlanTerm },
      ...current,
    ].slice(0, HISTORY_LIMIT));
    applySnapshot(restored);
  }

  function redo() {
    const restored = future[0];
    if (!restored) return;
    setFuture((current) => current.slice(1));
    setPast((current) => [
      ...current,
      { courses: selected, planYear: activePlanYear, planTerm: activePlanTerm },
    ].slice(-HISTORY_LIMIT));
    applySnapshot(restored);
  }

  function selectPlanTerm(planTerm: 1 | 2 | 3) {
    activeSearchId.current += 1;
    activeSearchController.current?.abort();
    activeSearchController.current = null;
    setIsSearching(false);
    setActivePlanTerm(planTerm);
    setResults([]);
    setResultsYear(null);
    setCourseSuggestions([]);
    setSearchTerm("");
    resetSearchFilter();
    setError("");
    setHasSearched(false);
    setShowSuggestions(false);
    setIsResultsExpanded(false);
  }

  function switchSection(currentCourse: PlannedCourse, nextSection: Course) {
    if (currentCourse.id === nextSection.id) {
      setSectionPickerCourse(null);
      return;
    }

    setSelected((current) => current.map((course) => (
      course.id === currentCourse.id && course.planYear === currentCourse.planYear && course.planTerm === currentCourse.planTerm
        ? { ...nextSection, planYear: currentCourse.planYear, planTerm: currentCourse.planTerm }
        : course
    )));
    setSectionPickerCourse(null);
  }

  function importSeedCourses(courses: PlannedCourse[]) {
    setSelected((current) => Array.from(new Map(
      [...current, ...courses].map((course) => [plannedCourseKey(course), course]),
    ).values()));
    if (courses[0]) {
      setActivePlanYear(courses[0].planYear);
      setActivePlanTerm(courses[0].planTerm);
    }
  }

  // The timetable grid carries its own min-width, so on screen it is normally
  // wider than the scroll box around it. Exports have to be sized from the
  // scrolled content instead of the visible box, or the last periods of the day
  // are cropped off the right edge. html-to-image renders screen styles, so the
  // print stylesheet's narrower overrides never apply here.
  async function renderScheduleImage() {
    const node = scheduleRef.current;
    if (!node) return null;

    const { toPng } = await import("html-to-image");
    // scrollWidth/scrollHeight measure the content, so the borders are added
    // back on for this border-box element. Deriving them from offsetWidth would
    // also pick up the scrollbar gutter, which the exported copy does not have.
    const style = window.getComputedStyle(node);
    const borderX = Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.borderRightWidth);
    const borderY = Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth);
    const width = Math.ceil(node.scrollWidth + borderX);
    const height = Math.ceil(node.scrollHeight + borderY);

    const dataUrl = await toPng(node, {
      backgroundColor: "#ffffff",
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        overflow: "visible",
        transform: "scale(1)",
        borderRadius: "0",
      },
    });

    return { dataUrl, width, height };
  }

  const handleExportImage = async () => {
    try {
      const image = await renderScheduleImage();
      if (!image) return;
      const link = document.createElement("a");
      link.download = `TU_Schedule_${activePlanYear}_Term_${activePlanTerm}.png`;
      link.href = image.dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to export image:", err);
      alert(language === "th" ? "เกิดข้อผิดพลาดในการบันทึกรูปภาพ" : "Failed to export image.");
    }
  };

  const handlePrintPDF = async () => {
    try {
      const image = await renderScheduleImage();
      if (!image) return;
      const { jsPDF } = await import("jspdf");

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      const imgWidth = 297;
      const imgHeight = (image.height * imgWidth) / image.width;
      const yOffset = imgHeight < 210 ? (210 - imgHeight) / 2 : 0;

      pdf.addImage(image.dataUrl, "PNG", 0, yOffset, imgWidth, imgHeight);
      pdf.save(`TU_Schedule_${activePlanYear}_Term_${activePlanTerm}.pdf`);
    } catch (err) {
      console.error("Failed to export PDF:", err);
      alert(language === "th" ? "เกิดข้อผิดพลาดในการบันทึก PDF" : "Failed to export PDF.");
    }
  };

  function openCalendarExport() {
    setCalendarStart("");
    setCalendarEnd("");
    setCalendarExportError("");
    setShowCalendarModal(true);
  }

  function closeCalendarExport() {
    setShowCalendarModal(false);
    setCalendarExportError("");
  }

  function handleCalendarExport(event: FormEvent) {
    event.preventDefault();
    setCalendarExportError("");
    if (!calendarStart || !calendarEnd) {
      setCalendarExportError(t.calendarMissingDates);
      return;
    }
    if (calendarEnd < calendarStart) {
      setCalendarExportError(t.calendarInvalidRange);
      return;
    }

    try {
      const calendar = createICalendar(activeCourses, {
        academicYear: year,
        semester: activePlanTerm,
        teachingStart: calendarStart,
        teachingEnd: calendarEnd,
        timezone: "Asia/Bangkok",
      }, { language });
      if (calendar.eventCount === 0) {
        setCalendarExportError(t.calendarNoMeetings);
        return;
      }

      const blob = new Blob([calendar.content], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `TU_Schedule_Year_${activePlanYear}_Term_${activePlanTerm}.ics`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      closeCalendarExport();
    } catch (calendarError) {
      console.error("Failed to export calendar:", calendarError);
      setCalendarExportError(t.calendarError);
    }
  }

  const days = language === "th" ? DAYS_TH : DAYS_EN;
  const planTermLabel = activePlanTerm === 3 ? t.summer : `${t.termShort} ${activePlanTerm}`;

  return (
    <div className={styles.appShell}>
      <header className={styles.header}>
        <a className={styles.brand} href="#top" aria-label="TU Class Check">
          <span className={styles.brandMark}><span>TU</span></span>
          <span><strong>TU class check</strong><small>{language === "th" ? "ตัวช่วยจัดตารางเรียน" : "Schedule planner"}</small></span>
        </a>
        <div className={styles.headerActions}>
          <NotificationCenter {...publicNotifications} language={language} />
          <ThemeToggle language={language} />
          <AuthMenu
            campusId={campusPreference}
            isLoading={isAuthLoading}
            language={language}
            liquidGlass={liquidGlass}
            onAuthenticated={synchronizeUser}
            onCampusChange={applyCampusPreference}
            onLiquidGlassChange={applyLiquidGlassPreference}
            onTimetableStyleChange={setTimetableStyle}
            onUserUpdated={setUser}
            timetableStyle={timetableStyle}
            realtimeSync={realtimeSync}
            onRealtimeSyncChange={setRealtimeSync}
            onSignedOut={(signedOutUserId) => {
              setHasResolvedAcknowledgement(false);
              if (signedOutUserId)setRealtimeSync(false);
              if (signedOutUserId) window.localStorage.removeItem(`${ACKNOWLEDGEMENT_STORAGE_PREFIX}:${signedOutUserId}`);
              syncGeneration.current += 1;
              cloudOwner.current = null;
              lastCloudSnapshot.current = null;
              if (signedOutUserId) {
                writeLocalSchedule(signedOutUserId, {
                  courses: selected,
                  activePlanYear,
                  activePlanTerm,
                  language,
                });
              }
              const guest = readLocalSchedule(undefined, true);
              const guestSignature = cloudScheduleSignature(
                guest.courses,
                guest.activePlanYear,
                guest.activePlanTerm,
                guest.language,
              );
              localOwner.current = localOwnerKey();
              lastLocalSnapshot.current = guestSignature;
              setActiveLocalOwner();
              setSelected(guest.courses);
              setActivePlanYear(guest.activePlanYear);
              setActivePlanTerm(guest.activePlanTerm);
              setLanguage(guest.language);
              resetHistory({
                courses: guest.courses,
                planYear: guest.activePlanYear,
                planTerm: guest.activePlanTerm,
              });
              applyCampusPreference(null);
              applyLiquidGlassPreference(false);
              setTimetableStyle(DEFAULT_TIMETABLE_STYLE);
              setUser(null);
              setHasCloudLoadSettled(false);
              setSyncState("local");
            }}
            user={user}
          />
          <Link href="/credit" className={styles.creditLink}>
            <Heart size={16} className={styles.heartIcon} />
            <span>{language === "th" ? "ผู้จัดทำ" : "Credit"}</span>
          </Link>
          <button
            aria-label={language === "th" ? "วิธีใช้งาน" : "How to use"}
            className={styles.helpButton}
            onClick={() => setShowHowToModal(true)}
            type="button"
          >
            <CircleHelp size={16} />
            <span>{language === "th" ? "วิธีใช้" : "How to use"}</span>
          </button>
          <button className={styles.languageToggle} onClick={() => setLanguage(language === "th" ? "en" : "th")} type="button">
            <Languages size={16} /> {language === "th" ? "EN" : "ไทย"}
          </button>
        </div>
      </header>

      <NotificationBanners
        dismiss={publicNotifications.dismiss}
        language={language}
        notifications={isAuthLoading || !hasResolvedAcknowledgement || showAcknowledgementModal || showHowToModal ? [] : publicNotifications.notifications}
      />

      <main id="top">
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>
          <div className={styles.heroNote} aria-hidden="true">
            <span>09:30</span><span className={styles.heroLine} /><span>12:30</span>
            <strong>{language === "th" ? "ไม่ชน ก็ลงตัว" : "No clash. Good to go."}</strong>
          </div>
        </section>

        <section className={styles.workspace}>
          <aside className={styles.searchPanel}>
            <div className={styles.panelHeading}>
              <div><span className={styles.step}>1</span><h2>{t.searchTitle}</h2></div>
              <p>{language === "th" ? <>ค้นหาด้วยรหัสวิชา ชื่อวิชา หรือรหัสกลุ่ม เช่น <span className={styles.searchHintAccent}>EL105</span>, <span className={styles.searchHintAccent}>English</span> หรือ <span className={styles.searchHintAccent}>910003</span></> : t.searchHint}</p>
            </div>

            <form onSubmit={submitSearch} className={styles.searchForm}>
              <div className={styles.termFields}>
                <label>{t.year}
                  <CustomSelect
                    value={year}
                    onChange={(val) => setYear(val)}
                    options={[
                      { value: 2569, label: "2569" },
                      { value: 2568, label: "2568" },
                      { value: 2567, label: "2567" },
                    ]}
                    triggerClassName={styles.customSelectLargeTrigger}
                  />
                </label>
                <label>{t.semester}
                  <CustomSelect<1 | 2 | 3>
                    aria-label={t.semester}
                    value={semester}
                    onChange={selectPlanTerm}
                    options={[
                      { value: 1, label: "1" },
                      { value: 2, label: "2" },
                      { value: 3, label: t.summer },
                    ]}
                    triggerClassName={styles.customSelectLargeTrigger}
                  />
                </label>
              </div>
              <label className={styles.searchLabel}>{t.courseCode}
                <div className={styles.searchControl}>
                  <span className={styles.searchInputWrap}><Search size={18} /><input value={searchTerm} onChange={(event) => { const value = event.target.value.toUpperCase(); setSearchTerm(value); setShowSuggestions(value.trim().length >= SUGGESTION_MIN_LENGTH); }} onFocus={() => setShowSuggestions(searchTerm.trim().length >= SUGGESTION_MIN_LENGTH)} onBlur={() => window.setTimeout(() => setShowSuggestions(false), 160)} onKeyDown={(event) => { if (event.key === "Escape") setShowSuggestions(false); }} placeholder={language === "th" ? "เช่น EL105, English หรือ 910003" : "EL105, English, or 910003"} autoComplete="off" aria-autocomplete="list" aria-controls="course-suggestions" aria-expanded={showSuggestions} role="combobox" /></span>
                  {showSuggestions && <div className={styles.suggestionBox} id="course-suggestions" role="listbox">
                    <div className={styles.suggestionHeading}><span>{t.suggestionTitle}</span>{isSuggesting && <LoaderCircle className={styles.spinner} size={14} />}</div>
                    {!isSuggesting && courseSuggestions.length === 0 ? <p>{t.noSuggestions}</p> : courseSuggestions.map((course) => <button aria-selected="false" key={isSectionSearch ? course.id : course.code} onMouseDown={(event) => event.preventDefault()} onClick={() => runSearch(course.code, isSectionSearch ? course.section : undefined)} role="option" type="button"><span><strong>{isSectionSearch ? `${t.section} ${course.section}` : course.code}</strong><small>{isSectionSearch ? `${course.code} · ${course.studyTime || "—"}` : language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh}</small></span><ChevronRight size={15} /></button>)}
                  </div>}
                </div>
              </label>
              <div aria-label={t.filterTitle} className={styles.searchFilters}>
                <div className={styles.searchFilterHeading}><span><Filter size={15} /></span><div><strong>{t.filterTitle}</strong><small>{hasSearched ? `${filteredResults.length} ${t.visibleClasses}` : t.filterHint}</small></div><button className={styles.filterReset} disabled={!canResetSearchFilter} onClick={resetSearchFilter} type="button">{t.resetFilter}</button></div>
                <div className={styles.searchFilterControls}>
                  <div className={styles.searchCampusGroup}>
                    <label className={styles.filterLabel} htmlFor="campus-filter">{t.filterCampus}</label>
                    <CustomSelect
                      id="campus-filter"
                      value={searchCampusFilter}
                      onChange={(val) => {
                        setSearchCampusFilter(val);
                        if (hasSearched && searchTerm.trim().length >= 2) void runSearch(searchTerm, undefined, val);
                      }}
                      options={[
                        { value: "all", label: t.allCampuses },
                        ...CAMPUSES.map((campus) => ({ value: campus.id, label: language === "th" ? campus.th : campus.en })),
                      ]}
                      triggerClassName={styles.customSelectSmallTrigger}
                    />
                  </div>
                  <div className={styles.searchLevelGroup}>
                    <label className={styles.filterLabel} htmlFor="level-filter">{t.filterLevel}</label>
                    <CustomSelect
                      id="level-filter"
                      value={searchLevelFilter}
                      onChange={(val) => setSearchLevelFilter(val)}
                      options={[
                        { value: "all", label: t.allLevels },
                        { value: "ปริญญาตรี โครงการปกติ", label: language === "th" ? "ปริญญาตรี โครงการปกติ" : "Bachelor - Regular" },
                        { value: "ปริญญาตรี โครงการพิเศษ", label: language === "th" ? "ปริญญาตรี โครงการพิเศษ" : "Bachelor - Special" },
                        { value: "ปริญญาตรี SIIT", label: language === "th" ? "ปริญญาตรี SIIT" : "Bachelor - SIIT" },
                      ]}
                      triggerClassName={styles.customSelectSmallTrigger}
                    />
                  </div>
                  <div className={styles.searchDayGroup}>
                    <span className={styles.filterLabel}>{t.filterDay}</span>
                    <div className={styles.dayFilterList} role="group" aria-label={t.filterDay}>
                      <button aria-pressed={searchDayFilters.length === 0} className={searchDayFilters.length === 0 ? styles.activeFilterDay : ""} onClick={() => setSearchDayFilters([])} type="button">{t.allDays}</button>
                      {days.map((day, dayIndex) => <button aria-pressed={searchDayFilters.includes(dayIndex)} className={searchDayFilters.includes(dayIndex) ? styles.activeFilterDay : ""} key={day} onClick={() => toggleSearchDay(dayIndex)} type="button">{day}</button>)}
                    </div>
                  </div>
                  <div className={styles.searchTimeGroup}>
                    <span className={styles.filterLabel}>{t.filterTime}</span>
                    <div className={styles.timeFilterInputs}>
                      <label>{t.from}
                        <CustomSelect
                          aria-label={t.from}
                          value={searchStartFilter}
                          onChange={(val) => updateSearchStart(val)}
                          options={START_TIME_OPTIONS.map((minutes) => ({ value: minutes, label: formatTime(minutes) }))}
                          triggerClassName={styles.customSelectMiniTrigger}
                        />
                      </label>
                      <span aria-hidden="true">—</span>
                      <label>{t.to}
                        <CustomSelect
                          aria-label={t.to}
                          value={searchEndFilter}
                          onChange={(val) => updateSearchEnd(val)}
                          options={END_TIME_OPTIONS.map((minutes) => ({ value: minutes, label: formatTime(minutes) }))}
                          triggerClassName={styles.customSelectMiniTrigger}
                        />
                      </label>
                    </div>
                    <div className={styles.timeRangeVisual}>
                      <div className={styles.timeRangeRail}>
                        <span aria-hidden="true" style={{ left: `${((searchStartFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%`, right: `${100 - ((searchEndFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%` }} />
                        <input aria-label={language === "th" ? "เลื่อนเวลาเริ่มต้น" : "Adjust start time"} aria-valuetext={formatTime(searchStartFilter)} max={END_MINUTES} min={START_MINUTES} onChange={(event) => updateSearchStart(Number(event.target.value))} step={60} type="range" value={searchStartFilter} />
                        <input aria-label={language === "th" ? "เลื่อนเวลาสิ้นสุด" : "Adjust end time"} aria-valuetext={formatTime(searchEndFilter)} max={END_MINUTES} min={START_MINUTES} onChange={(event) => updateSearchEnd(Number(event.target.value))} step={60} type="range" value={searchEndFilter} />
                      </div>
                      <div><small>07:00</small>{searchStartFilter !== START_MINUTES && <b style={{ left: `${((searchStartFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%` }}>{formatTime(searchStartFilter)}</b>}{searchEndFilter !== END_MINUTES && <b style={{ left: `${((searchEndFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%` }}>{formatTime(searchEndFilter)}</b>}<small>23:00</small></div>
                    </div>
                  </div>
                </div>
              </div>
              <button className={styles.searchButton} disabled={isSearching || searchTerm.trim().length < 2} type="submit">
                {isSearching ? <LoaderCircle className={styles.spinner} size={18} /> : <Search size={18} />} {isSearching ? t.searching : t.search}
              </button>
            </form>

            {!hasSearched && <div className={styles.suggestions}><span>{t.suggestions}</span>{["AC201", "TU100", "CS101"].map((code) => <button key={code} onClick={() => runSearch(code)} type="button">{code}<ChevronRight size={14} /></button>)}</div>}

            {hasSearched && <div className={styles.resultsHeader}><h3>{t.results}</h3><span>{filteredResults.length}</span></div>}
            {error && <div className={styles.inlineError}><CircleAlert size={18} /><span>{error}</span></div>}
            {hasSearched && !isSearching && !error && results.length === 0 && <div className={styles.emptyResults}><BookOpen size={27} /><strong>{t.noResults}</strong><span>{t.noResultsHint}</span></div>}
            {hasSearched && !isSearching && !error && results.length > 0 && filteredResults.length === 0 && <div className={styles.emptyResults}><Filter size={27} /><strong>{t.filterEmpty}</strong><span>{t.filterEmptyHint}</span></div>}
            {hasSearched && !isSearching && !error && resultsYear && <div className={styles.previousYearNotice}><CalendarDays size={15} /><span>{t.previousYearResults} <strong>{resultsYear}</strong></span></div>}

            <div className={styles.resultsList}>
              {filteredResults.slice(0, isResultsExpanded ? undefined : 3).map((course) => {
                const isSelected = activeCourses.some((item) => item.id === course.id);
                const hasSelectedCode = activeCourses.some((item) => item.code === course.code);
                return <article className={`${styles.courseResult} ${isSelected ? styles.resultSelected : ""}`} key={course.id}>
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
                  <button type="button" onClick={() => requestAddCourse(course)}>{isSelected ? <Check size={16} /> : <Plus size={16} />}{isSelected ? t.selected : hasSelectedCode ? t.changeSection : t.add}</button>
                </article>;
              })}
            </div>

            {hasSearched && filteredResults.length > 3 && (
              <button
                type="button"
                className={styles.expandButton}
                onClick={() => setIsResultsExpanded(!isResultsExpanded)}
              >
                {isResultsExpanded ? (
                  <>
                    <ChevronUp size={14} />
                    {t.showLess}
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} />
                    {t.showMore} (+{filteredResults.length - 3})
                  </>
                )}
              </button>
            )}
          </aside>

          <section className={styles.schedulePanel}>
            <div className={styles.scheduleHeading}>
              <div><span className={styles.step}>2</span><div><h2>{t.schedule}</h2><p>{t.fourYearPlan} · {t.yearShort} {activePlanYear} · {planTermLabel}</p><span className={`${styles.saveState} ${syncState === "error" ? styles.saveError : ""}`}>{syncState === "saving" ? <LoaderCircle className={styles.spinner} size={14} /> : syncState === "error" ? <CircleAlert size={14} /> : <Check size={14} />}{syncState === "saving" ? t.cloudSaving : syncState === "error" ? t.cloudError : user ? t.cloudSaved : t.saved}</span></div></div>
              <div className={styles.scheduleActions}>
                <div className={styles.scheduleActionMain}>
                  <button disabled={!activeCourses.length} onClick={handleExportImage} type="button"><Download size={16} />{t.exportImage}</button>
                  <button disabled={!activeCourses.length} onClick={handlePrintPDF} type="button"><Printer size={16} />{t.exportPdf}</button>
                  <button disabled={!activeCourses.length} onClick={openCalendarExport} type="button"><CalendarDays size={16} />{t.exportCalendar}</button>
                </div>
                <div className={styles.scheduleActionSeeds}>
                  <button aria-label={t.undo} className={styles.historyButton} disabled={!past.length} onClick={undo} title={t.undo} type="button"><Undo2 size={17} /></button>
                  <button aria-label={t.redo} className={styles.historyButton} disabled={!future.length} onClick={redo} title={t.redo} type="button"><Redo2 size={17} /></button>
                  <button disabled={!selected.length} onClick={() => { setSeedModalMode("export"); setShowSeedModal(true); }} type="button"><KeyRound size={16} />{t.shareSeed}</button>
                  <button onClick={() => { setSeedModalMode("import"); setShowSeedModal(true); }} type="button"><FileInput size={16} />{t.importSeed}</button>
                  <button aria-label={t.clear} className={styles.iconButton} disabled={!activeCourses.length} onClick={() => setPendingConfirmAction({ kind: "clear" })} title={t.clear} type="button"><Trash2 size={17} /></button>
                </div>
              </div>
            </div>

            <div className={styles.planControls}>
              <div className={styles.yearTabs} aria-label={t.studyYear}>
                {[1, 2, 3, 4].map((planYear) => <button className={activePlanYear === planYear ? styles.activePlanTab : ""} key={planYear} onClick={() => setActivePlanYear(planYear as 1 | 2 | 3 | 4)} type="button"><small>{t.studyYear}</small><strong>{planYear}</strong></button>)}
              </div>
              <div aria-label={t.semester} className={styles.termTabs} role="group">
                {[1, 2, 3].map((planTerm) => <button aria-pressed={activePlanTerm === planTerm} className={activePlanTerm === planTerm ? styles.activeTermTab : ""} key={planTerm} onClick={() => selectPlanTerm(planTerm as 1 | 2 | 3)} type="button">{planTerm === 3 ? t.summer : `${t.termShort} ${planTerm}`}</button>)}
              </div>
            </div>

            <div className={styles.creditSummary}>
              <div><span>{t.termCredits}</span><strong>{termCredits}</strong><small>{t.credit}</small></div>
              <div><span>{t.yearCredits}</span><strong>{yearCredits}</strong><small>{t.credit}</small></div>
              <div><span>{t.allCredits}</span><strong>{allCredits}</strong><small>{t.credit}</small></div>
            </div>

            {quotaCourses.length > 0 && <aside aria-label={t.quotaTitle} className={styles.quotaNotice}>
              <span className={styles.quotaIcon}><BellRing size={19} /></span>
              <div><strong>{t.quotaTitle}</strong><p>{t.quotaHint}</p><div className={styles.quotaCourses}>{quotaCourses.map((course) => <span key={course.id}><b>{course.code}</b>{course.note}</span>)}</div></div>
            </aside>}

            <div aria-live="polite" className={`${styles.statusCard} ${conflicts.length ? styles.statusConflict : ""}`} role={conflicts.length ? "alert" : undefined}>
              <span className={styles.statusIcon}>{conflicts.length ? <AlertTriangle size={22} /> : <Check size={22} />}</span>
              <div><strong>{conflicts.length ? `${t.conflict} · ${conflicts.length}` : t.ready}</strong><span>{conflicts.length ? t.conflictHint : t.readyHint}</span></div>
              <span className={styles.statusCount}>{conflicts.length || activeCourses.length}</span>
            </div>

            {!hasLoaded ? <ScheduleSkeleton /> : activeCourses.length === 0 ? <div className={styles.emptySchedule}>
              <div className={styles.emptyCalendar}><CalendarDays size={34} /><span>+</span></div><strong>{t.emptyTitle}</strong><p>{t.emptyHint}</p>
            </div> : <>
              <div className={`${styles.weekScroll} ${isClassicTimetable ? styles.weekScrollClassic : styles.weekScrollPeriod}`} ref={scheduleRef}>
                <div className={styles.timelineHeader}>
                  {isClassicTimetable
                    ? <span className={styles.timelineCorner}>{dayTimeLabel}</span>
                    : <span className={styles.timelineCorner} aria-label={dayTimeLabel} />}
                  <div className={styles.timeHeader}>
                    {isClassicTimetable
                      ? CLASSIC_HOURS.map((hour) => <span className={styles.timeLabel} key={hour} style={{ left: `${classicPosition(hour * 60 + 30)}%` }}>{formatTime(hour * 60)}</span>)
                      : <>
                        {TIMETABLE_LABELS.map((minutes) => <span className={styles.timeLabel} key={minutes} style={{ left: `${timetablePosition(minutes + TIMETABLE_PERIOD_MINUTES / 2)}%` }}>{formatTimelineTime(minutes)}–{formatTimelineTime(minutes + TIMETABLE_PERIOD_MINUTES)}</span>)}
                        {TIMETABLE_BOUNDARIES.slice(1, -1).map((minutes) => <span aria-hidden="true" className={styles.timeGridLine} key={`header-line-${minutes}`} style={{ left: `${timetablePosition(minutes)}%` }} />)}
                      </>}
                  </div>
                </div>
                <div className={styles.timelineBody}>
                  {days.map((day, dayIndex) => {
                    const dayMeetings = meetings.filter((meeting) => meeting.day === dayIndex);
                    return <div className={styles.dayRow} key={day}>
                      <div className={styles.dayLabel}><small>{dayIndex + 1}</small><strong>{day}</strong></div>
                      <div className={styles.dayTrack}>
                        {!isClassicTimetable && TIMETABLE_BOUNDARIES.slice(1, -1).map((minutes) => <span aria-hidden="true" className={styles.timeGridLine} key={`day-${dayIndex}-line-${minutes}`} style={{ left: `${timetablePosition(minutes)}%` }} />)}
                        {dayMeetings.map((meeting) => {
                          const courseIndex = activeCourses.findIndex((course) => course.id === meeting.courseId);
                          const course = activeCourses[courseIndex];
                          // The classic grid spans the planner's whole 07:00-23:00 range, so
                          // nothing needs clamping; the period grid stops at 21:30 and hides
                          // anything that falls entirely outside it.
                          const visibleStart = isClassicTimetable ? meeting.start : Math.max(meeting.start, TIMETABLE_START_MINUTES);
                          const visibleEnd = isClassicTimetable ? meeting.end : Math.min(meeting.end, TIMETABLE_END_MINUTES);
                          if (visibleEnd <= visibleStart) return null;
                          const left = isClassicTimetable ? classicPosition(visibleStart) : timetablePosition(visibleStart);
                          const blockWidth = (isClassicTimetable ? classicPosition(visibleEnd) : timetablePosition(visibleEnd)) - left;
                          const overlapping = dayMeetings.filter((other) => meeting.start < other.end && other.start < meeting.end);
                          const slot = overlapping.findIndex((other) => other.courseId === meeting.courseId && other.start === meeting.start);
                          const laneHeight = 100 / overlapping.length;
                          // A small block drops its lower-priority lines, so the full
                          // details stay reachable on hover.
                          const blockTitle = [
                            `${meeting.courseCode} ${courseName(course, language)}`.trim(),
                            `${meeting.startLabel}–${meeting.endLabel}`,
                            meeting.room,
                            `${t.section} ${course.section}`,
                          ].filter(Boolean).join(" · ");
                          return <button aria-label={`${t.courseDetailTitle}: ${blockTitle}`} className={`${styles.classBlock} ${conflictingCodes.has(meeting.courseCode) ? styles.blockConflict : ""}`} key={`${meeting.courseId}-${meeting.day}-${meeting.start}`} onClick={() => openCourseDetail(course)} title={blockTitle} type="button" style={{ "--course-color": COURSE_COLORS[courseIndex % COURSE_COLORS.length], left: `${Math.max(0, left)}%`, width: `${Math.max(3, blockWidth)}%`, top: `calc(${slot * laneHeight}% + 3px)`, height: `calc(${laneHeight}% - 6px)` } as React.CSSProperties}>
                            <strong>{meeting.courseCode}</strong>
                            <span className={styles.blockName}>{courseName(course, language)}</span>
                            <span className={styles.blockTime}>
                              <span className={styles.blockTimeFull}>{meeting.startLabel}–{meeting.endLabel}</span>
                              <span className={styles.blockTimeShort}>{meeting.startLabel}</span>
                            </span>
                            <small className={styles.blockRoom}><MapPin size={9} /><span>{meeting.room}</span></small>
                            <em className={styles.blockSection}>{t.section} {course.section}</em>
                          </button>;
                        })}
                      </div>
                    </div>;
                  })}
                </div>
              </div>
            </>}

            {conflicts.length > 0 && <div className={styles.conflictList}>{conflicts.map((item) => <div key={item.id}><AlertTriangle size={18} /><span><strong>{item.kind === "class" ? t.classConflict : t.examConflict}</strong><small>{item.first} × {item.second} · {item.detail}</small></span></div>)}</div>}

            {sectionRecommendations.length > 0 && <section className={styles.recommendationBox}>
              <div className={styles.recommendationHeading}><Lightbulb size={19} /><div><strong>{t.alternativeTitle}</strong><span>{t.alternativeHint}</span></div></div>
              <div className={styles.recommendationList}>{sectionRecommendations.map((recommendation) => <article key={`${recommendation.course.id}-${recommendation.section.id}`}>
                <div><strong>{recommendation.course.code}</strong><span>{t.section} {recommendation.course.section} → {t.section} {recommendation.section.section}</span><small>{recommendation.section.studyTime.replace(/\n/g, " · ")}</small></div>
                <button onClick={() => switchSection(recommendation.course, recommendation.section)} type="button">{t.switchToSection} {recommendation.section.section}</button>
              </article>)}</div>
            </section>}

            {activeCourses.length > 0 && <div className={styles.selectedSection}>
              <div className={styles.sectionTitle}><h3>{t.selectedCourses}</h3><span>{user ? t.cloudPrivacy : t.privacy}</span></div>
              <div className={styles.selectedGrid}>{activeCourses.map((course, index) => {
                const sectionKey = courseSectionKey(course);
                const sections = sectionsByCourse[sectionKey] || [];
                const hasMultipleSections = sections.length > 1;
                const isPickerOpen = sectionPickerCourse === sectionKey;

                return <article key={`${course.id}-${course.planYear}-${course.planTerm}`} style={{ "--course-color": COURSE_COLORS[index % COURSE_COLORS.length] } as React.CSSProperties}>
                  <span className={styles.colorBar} /><div><strong>{course.code}</strong><h4>{language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh}</h4><p>{t.section} {course.section} · {course.studyTime ? course.studyTime.replace(/\n/g, " · ") : t.noClassTime} · {course.credits} {t.credit}</p>{(course.campus || course.instructor) && <small className={styles.selectedCourseInfo}>{[course.campus, course.instructor].filter(Boolean).join(" · ")}</small>}
                    {hasMultipleSections && <div className={styles.sectionSwitch}>
                      <button aria-expanded={isPickerOpen} aria-controls={`sections-${course.id}`} className={styles.sectionSwitchButton} onClick={() => setSectionPickerCourse(isPickerOpen ? null : sectionKey)} type="button"><Repeat2 size={13} />{t.changeSection}<ChevronDown size={13} /></button>
                      {isPickerOpen && <div className={styles.sectionPicker} id={`sections-${course.id}`} role="group" aria-label={`${t.chooseSection}: ${course.code}`}>
                        {sections.map((section) => <button className={section.id === course.id ? styles.activeSectionOption : ""} disabled={section.id === course.id} key={section.id} onClick={() => switchSection(course, section)} type="button"><strong>{t.section} {section.section}{sectionProgramLabel(section, language) ? ` · ${sectionProgramLabel(section, language)}` : ""}</strong><span>{section.studyTime ? section.studyTime.replace(/\n/g, " · ") : t.noClassTime}</span></button>)}
                      </div>}
                    </div>}
                  </div>
                  <button className={styles.removeCourseButton} type="button" onClick={() => setPendingConfirmAction({ kind: "remove", course })} title={t.remove}><X size={17} /></button>
                </article>;
              })}</div>
            </div>}

            {activeCourses.length > 0 && <div className={styles.examSection}>
              <div className={styles.sectionTitle}><h3>{t.examPlan}</h3><span>{exams.length}</span></div>
              {exams.length ? <div className={styles.examList}>{exams.map((exam) => <div key={`${exam.courseId}-${exam.type}`}><span className={styles.examType}>{exam.type === "MIDTERM" ? t.midterm : t.final}</span><strong>{exam.courseCode}</strong><span>{exam.date}</span><span>{exam.timeLabel}</span><small>{exam.room}</small></div>)}</div> : <div className={styles.noExam}><CalendarDays size={18} />{t.noExam}</div>}
            </div>}
          </section>
        </section>
      </main>

      <div className={styles.supporterHome}><DonorShoutouts compact language={language} shoutouts={publicNotifications.shoutouts} /></div>

      <footer className={styles.footer}>
        <span className={styles.footerMark}>TU</span>
        <div className={styles.footerContent}>
          <p>{t.footer}</p>
          <div className={styles.footerLinks}>
            <button className={styles.footerLink} onClick={() => setShowFeedbackModal(true)} type="button">
              <AlertTriangle size={12} className={styles.footerLinkIcon} />
              <span>{language === "th" ? "แจ้งปัญหาการใช้งาน / ข้อเสนอแนะ" : "Report Bug / Feedback"}</span>
            </button>
            <Link className={styles.footerLink} href="/terms">
              <span>{language === "th" ? "ข้อกำหนดการใช้งาน" : "Terms of Service"}</span>
            </Link>
            <Link className={styles.footerLink} href="/privacy">
              <span>{language === "th" ? "นโยบายความเป็นส่วนตัว" : "Privacy Policy"}</span>
            </Link>
          </div>
        </div>
      </footer>

      {showFeedbackModal && <FeedbackModal language={language} onClose={() => setShowFeedbackModal(false)} />}

      <ScheduleSeedModal
        courses={selected}
        initialMode={seedModalMode}
        isOpen={showSeedModal}
        key={seedModalMode}
        language={language}
        onClose={() => setShowSeedModal(false)}
        onImport={importSeedCourses}
      />

      <HowToModal
        dontShowAgain={dontShowHowToAgain}
        isOpen={showHowToModal}
        language={language}
        onClose={() => setShowHowToModal(false)}
        onDontShowAgainChange={(value) => {
          setDontShowHowToAgain(value);
          if (value) {
            window.localStorage.setItem(HOW_TO_STORAGE_KEY, "true");
          } else {
            window.localStorage.removeItem(HOW_TO_STORAGE_KEY);
          }
        }}
      />

      <AcknowledgementModal
        isOpen={showAcknowledgementModal}
        key={user?.$id || "guest"}
        language={language}
        onAccept={() => {
          const owner = user?.$id || "guest";
          window.localStorage.setItem(`${ACKNOWLEDGEMENT_STORAGE_PREFIX}:${owner}`, "true");
          setShowAcknowledgementModal(false);
          if (!dontShowHowToAgain) setShowHowToModal(true);
        }}
      />

      {showCalendarModal && (
        <div className={styles.modalOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeCalendarExport();
        }}>
          <div
            aria-describedby="calendar-export-hint"
            aria-labelledby="calendar-export-title"
            aria-modal="true"
            className={styles.calendarDialog}
            role="dialog"
          >
            <div className={styles.calendarDialogHeader}>
              <span className={styles.calendarDialogIcon}><CalendarDays size={23} /></span>
              <div>
                <small>{t.exportCalendar}</small>
                <h2 id="calendar-export-title">{t.calendarTitle}</h2>
              </div>
              <button aria-label={t.calendarClose} className={styles.calendarDialogClose} onClick={closeCalendarExport} type="button"><X size={18} /></button>
            </div>

            <form className={styles.calendarForm} noValidate onSubmit={handleCalendarExport}>
              <p id="calendar-export-hint">{t.calendarHint}</p>
              <div className={styles.calendarTermContext}>
                <span>{t.calendarTerm}</span>
                <strong>{t.studyYear} {activePlanYear} · {planTermLabel} · {activeCourses.length} {t.courses}</strong>
              </div>
              <div className={styles.calendarDateFields}>
                <label>
                  <span>{t.calendarStart}</span>
                  <input autoFocus onChange={(event) => { setCalendarStart(event.target.value); setCalendarExportError(""); }} required type="date" value={calendarStart} />
                </label>
                <label>
                  <span>{t.calendarEnd}</span>
                  <input min={calendarStart || undefined} onChange={(event) => { setCalendarEnd(event.target.value); setCalendarExportError(""); }} required type="date" value={calendarEnd} />
                </label>
              </div>
              <div className={styles.calendarTimezone}><Clock3 size={15} /><span>{t.calendarTimezone}</span></div>
              {calendarExportError && <div className={styles.calendarExportError} role="alert"><CircleAlert size={17} /><span>{calendarExportError}</span></div>}
              <div className={styles.calendarDialogActions}>
                <button onClick={closeCalendarExport} type="button">{t.calendarCancel}</button>
                <button type="submit"><CalendarDays size={17} />{t.calendarDownload}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailCourse && (() => {
        const sections = sectionsByCourse[courseSectionKey(detailCourse)] || [];
        const meetingList = parseMeetings(detailCourse);
        const examList = parseExams(detailCourse);
        const program = sectionProgramLabel(detailCourse, language);
        // Seats are deliberately absent: capacity/enrolled/available/reserve go
        // stale the moment REG moves, and a stale seat count invites a bad call.
        const facts: Array<[string, string]> = [
          [t.campusLabel, detailCourse.campus],
          [t.level, detailCourse.levelName || ""],
          [t.revision, [detailCourse.revisionCode, detailCourse.versionYear].filter(Boolean).join(" · ")],
          [t.instructorLabel, detailCourse.instructor?.replace(/\n/g, " · ") || ""],
          [t.programLabel, detailCourse.program || ""],
          [t.classSetLabel, detailCourse.classSetDescription || detailCourse.classSet || ""],
        ].filter(([, value]) => Boolean(value)) as Array<[string, string]>;

        return (
          <div className={styles.modalOverlay} onClick={closeCourseDetail}>
            <div aria-labelledby="course-detail-title" aria-modal="true" className={`${styles.modalContent} ${styles.detailModal}`} onClick={(event) => event.stopPropagation()} role="dialog">
              <div className={styles.detailHeader}>
                <div>
                  <span className={styles.detailCode} style={{ "--course-color": COURSE_COLORS[activeCourses.findIndex((item) => item.id === detailCourse.id) % COURSE_COLORS.length] } as React.CSSProperties}>{detailCourse.code}</span>
                  <h3 id="course-detail-title">{courseName(detailCourse, language)}</h3>
                  <p>{t.section} {detailCourse.section}{program ? ` · ${program}` : ""} · {detailCourse.credits} {t.credit}</p>
                </div>
                <button aria-label={t.closeDetail} className={styles.detailClose} onClick={closeCourseDetail} type="button"><X size={18} /></button>
              </div>

              <div className={styles.detailBody}>
                <section>
                  <h4>{t.classTimeLabel}</h4>
                  {meetingList.length ? <ul className={styles.detailTimes}>
                    {meetingList.map((meeting) => <li key={`${meeting.day}-${meeting.start}`}>
                      <strong>{days[meeting.day]}</strong>
                      <span>{meeting.startLabel}–{meeting.endLabel}</span>
                      <small><MapPin size={12} />{meeting.room || "—"}</small>
                    </li>)}
                  </ul> : <p className={styles.detailEmpty}>{t.noClassTime}</p>}
                </section>

                <section>
                  <h4>{t.examPlan}</h4>
                  {examList.length ? <ul className={styles.detailTimes}>
                    {examList.map((exam) => <li key={exam.type}>
                      <strong>{exam.type === "MIDTERM" ? t.midterm : t.final}</strong>
                      <span>{exam.date} · {exam.timeLabel}</span>
                      <small><MapPin size={12} />{exam.room || "—"}</small>
                    </li>)}
                  </ul> : <p className={styles.detailEmpty}>{t.noExam}</p>}
                </section>

                {facts.length > 0 && <section>
                  <dl className={styles.detailFacts}>
                    {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                    {detailCourse.quotaFlag && <div>
                      <dt>{t.quotaLabel}</dt>
                      <dd>{detailCourse.quotaFlag.trim().toUpperCase() === "Y"
                        ? <span className={styles.detailQuotaYes}><Check size={13} strokeWidth={3} />{language === "th" ? "ต้องขอโควตา" : "Quota required"}</span>
                        : <span className={styles.detailQuotaNo}><X size={13} strokeWidth={3} />{language === "th" ? "ไม่ต้องขอโควตา" : "No quota needed"}</span>}</dd>
                    </div>}
                  </dl>
                </section>}

                {detailCourse.courseDetails && <section>
                  <h4>{t.courseDetailsLabel}</h4>
                  <p className={styles.detailProse}>{detailCourse.courseDetails}</p>
                </section>}

                {detailCourse.note && <section>
                  <h4>{t.noteLabel}</h4>
                  <p className={styles.detailProse}>{detailCourse.note}</p>
                </section>}

              </div>

              <div className={`${styles.modalFooter} ${styles.confirmModalFooter}`}>
                <button className={styles.modalCancelButton} onClick={closeCourseDetail} type="button">{t.done}</button>
                <button aria-expanded={isDetailPickerOpen} onClick={() => setIsDetailPickerOpen(!isDetailPickerOpen)} type="button">
                  <Repeat2 size={15} />{t.changeSection}
                </button>
              </div>
            </div>

            {isDetailPickerOpen && <div className={styles.sectionPickerOverlay} onClick={() => setIsDetailPickerOpen(false)}>
              <div aria-labelledby="section-picker-title" aria-modal="true" className={styles.sectionPickerDialog} onClick={(event) => event.stopPropagation()} role="dialog">
                <div className={styles.sectionPickerHeader}>
                  <div>
                    <span>{detailCourse.code}</span>
                    <h3 id="section-picker-title">{t.chooseSection}</h3>
                    <p>{t.section} {detailCourse.section} · {courseName(detailCourse, language)}</p>
                  </div>
                  <button aria-label={t.closeSectionPicker} className={styles.detailClose} onClick={() => setIsDetailPickerOpen(false)} type="button"><X size={18} /></button>
                </div>
                <div className={styles.sectionPickerPopupBody}>
                  {sections.length ? <div className={styles.sectionPickerPopupList} role="group" aria-label={`${t.chooseSection}: ${detailCourse.code}`}>
                    {sections.map((section) => <button className={section.id === detailCourse.id ? styles.activeSectionOption : ""} disabled={section.id === detailCourse.id} key={section.id} onClick={() => { switchSection(detailCourse, section); setIsDetailPickerOpen(false); }} type="button">
                      <strong>{t.section} {section.section}{sectionProgramLabel(section, language) ? ` · ${sectionProgramLabel(section, language)}` : ""}</strong>
                      <span>{section.studyTime ? section.studyTime.replace(/\n/g, " · ") : t.noClassTime}</span>
                    </button>)}
                  </div> : <p className={styles.detailEmpty}>{t.noSections}</p>}
                </div>
                <div className={styles.sectionPickerPopupFooter}>
                  <button onClick={() => setIsDetailPickerOpen(false)} type="button">{t.cancel}</button>
                </div>
              </div>
            </div>}
          </div>
        );
      })()}

      {showLimitModal && (
        <div className={styles.modalOverlay} onClick={() => setShowLimitModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalIcon}><AlertTriangle size={28} /></div>
              <h3>{language === "th" ? "ไม่สามารถเพิ่มวิชาเรียนได้" : "Cannot Add Course"}</h3>
            </div>
            <div className={styles.modalBody}>
              <p>
                {language === "th"
                  ? `คุณลงทะเบียนเรียนได้ไม่เกิน ${MAX_TERM_CREDITS} หน่วยกิตต่อภาคเรียน`
                  : `You can register for a maximum of ${MAX_TERM_CREDITS} credits per semester.`}
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button onClick={() => setShowLimitModal(false)} type="button">
                {language === "th" ? "เข้าใจแล้ว" : "Got it"}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingConfirmAction && (
        <div className={styles.modalOverlay} onClick={() => setPendingConfirmAction(null)}>
          <div
            aria-describedby="planner-confirm-hint"
            aria-labelledby="planner-confirm-title"
            aria-modal="true"
            className={styles.modalContent}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalIcon}><AlertTriangle size={28} /></div>
              <h3 id="planner-confirm-title">
                {pendingConfirmAction.kind === "replace" || pendingConfirmAction.kind === "duplicate"
                  ? t.alreadySelectedTitle
                  : pendingConfirmAction.kind === "remove"
                    ? t.removeTitle
                    : t.clearTitle}
              </h3>
            </div>
            <div className={styles.modalBody}>
              <p id="planner-confirm-hint">
                {pendingConfirmAction.kind === "replace"
                  ? pendingConfirmAction.existing.id === pendingConfirmAction.incoming.id
                    ? `${pendingConfirmAction.incoming.code} · ${t.alreadySelectedHint}`
                    : `${pendingConfirmAction.incoming.code} · ${t.replaceSectionHint} ${pendingConfirmAction.existing.section} → ${pendingConfirmAction.incoming.section}`
                  : pendingConfirmAction.kind === "duplicate"
                    ? `${pendingConfirmAction.incoming.code} · ${t.alreadySelectedElsewhereHint} (${t.studyYear} ${pendingConfirmAction.existing.planYear} · ${t.termShort} ${pendingConfirmAction.existing.planTerm})`
                    : pendingConfirmAction.kind === "remove"
                      ? `${pendingConfirmAction.course.code} · ${t.section} ${pendingConfirmAction.course.section} · ${t.removeHint}`
                      : t.clearHint}
              </p>
            </div>
            <div className={`${styles.modalFooter} ${styles.confirmModalFooter}`}>
              <button className={styles.modalCancelButton} onClick={() => setPendingConfirmAction(null)} type="button">{t.cancel}</button>
              <button onClick={confirmPendingAction} type="button">
                {pendingConfirmAction.kind === "replace"
                  ? t.confirmReplace
                  : pendingConfirmAction.kind === "duplicate"
                    ? t.confirmDuplicate
                    : pendingConfirmAction.kind === "remove"
                      ? t.confirmRemove
                      : t.confirmClear}
              </button>
            </div>
          </div>
        </div>
      )}

      {realtimeNotice && (
        <div aria-live="polite" className={styles.realtimeToast} role="status">
          <Radio size={14} />
          <span>{realtimeNotice}</span>
        </div>
      )}
    </div>
  );
}
