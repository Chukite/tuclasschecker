"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MotionTabList } from "@/components/Motion";
import {
  BookOpenCheck,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Clock3,
  ExternalLink,
  GraduationCap,
  ListPlus,
  LoaderCircle,
  Save,
  Search,
  Settings2,
  TriangleAlert,
} from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import CurriculumChecklist from "@/components/CurriculumChecklist";
import GraduationCreditSummary from "@/components/GraduationCreditSummary";
import StudyPlanGaps from "@/components/StudyPlanGaps";
import {
  readAcademicProfile,
  readCourseGroupAssignments,
  readCourseProgress,
  saveAcademicProfilePreference,
  saveCourseGroupAssignmentsPreference,
  saveCourseProgressPreference,
  type AuthUser,
} from "@/lib/appwrite";
import {
  calculateGraduationProgress,
  courseGroupAssignmentKey,
  curriculumSourceHref,
  facultyName,
  focusOptionsForProgram,
  findCurriculumFocusOption,
  findCurriculumPathway,
  normalizeCourseCode,
  type CourseProgressOverrides,
  type CourseGroupAssignments,
  type CurriculumCourse,
  type CurriculumCourseList,
  programName,
  pathwayName,
  focusOptionName,
  type AcademicProfile,
  type CourseProgressStatus,
  type PlannedCourseProgress,
  type RequirementGroupProgress,
  type RequirementProgress,
  type RequirementProgressStatus,
  type StudyTerm,
  type StudyYear,
} from "@/lib/curriculum-progress";
import type { CurriculumProgram } from "@/lib/curriculum";
import type { CurriculumCatalog } from "@/lib/curriculum-data";
import type { ExemptedCourse, Language, PlannedCourse } from "@/lib/types";
import styles from "./Planner.module.css";
import reportStyles from "./GraduationReport.module.css";

export type GraduationProgressProps = {
  catalog: CurriculumCatalog;
  courses: PlannedCourse[];
  exemptedCourses?: ExemptedCourse[];
  language: Language;
  onUserUpdated: (user: AuthUser) => void;
  user: AuthUser | null;
  mode?: "report" | "settings";
  /** Kept optional for older callers; report status is now student-selected. */
  currentPlanYear?: StudyYear;
  currentPlanTerm?: StudyTerm;
};

const copy = {
  th: {
    eyebrow: "เส้นทางสู่ปริญญา",
    title: "ความคืบหน้าการสำเร็จการศึกษา",
    edit: "แก้ไขคณะและหลักสูตร",
    faculty: "คณะ / วิทยาลัย",
    facultyPlaceholder: "เลือกคณะหรือวิทยาลัย",
    major: "สาขาวิชา / หลักสูตร",
    majorPlaceholder: "เลือกสาขาวิชาหรือหลักสูตร",
    pathway: "แผนการเรียน / แขนง",
    pathwayPlaceholder: "เลือกแผนการเรียน",
    focus: "รูปแบบการเรียน / เน้นหนัก",
    focusPlaceholder: "เลือกความสนใจหรือเน้นหนัก",
    save: "บันทึกโปรไฟล์การศึกษา",
    cancel: "ยกเลิก",
    saving: "กำลังบันทึก",
    saveError: "บันทึกโปรไฟล์การศึกษาไม่สำเร็จ กรุณาลองอีกครั้ง",
    profileHint: "เลือกสถานะจริงของแต่ละวิชา เพื่อให้หน่วยกิตที่เรียนจบ กำลังเรียน และวางแผนไว้ถูกต้อง",
    required: "หน่วยกิตที่หลักสูตรกำหนด",
    creditProgress: "ความคืบหน้าหน่วยกิต",
    creditProgressHint: "เปอร์เซ็นต์นี้นับเฉพาะหน่วยกิตที่เรียนจบและจับคู่กับหมวดของคณะและหลักสูตรที่เลือกแล้ว วิชาที่ยังไม่จัดหมวดจะยังไม่นับ",
    requirementsSatisfied: "ข้อกำหนดที่ผ่าน",
    coursesNeedingReview: "วิชาที่ต้องตรวจสอบ",
    reviewBreakdown: "วิชาที่ยังไม่จัดหมวดหลักสูตร",
    completed: "เรียนจบแล้ว",
    inProgress: "กำลังเรียน",
    planned: "วางแผนไว้",
    remaining: "ต้องเติมในแผน",
    myCourses: "รายวิชาของฉัน",
    exemptedCourses: "วิชาที่ได้รับการยกเว้น",
    exemptedStatus: "ได้รับการยกเว้น",
    curriculumView: "โครงสร้างหลักสูตร",
    courseCatalogView: "วิชาจากหลักสูตร",
    courseCatalogHint: "รายวิชาจากเอกสารหลักสูตร รายการวิชาเลือกหรือวิชาบังคับเลือกเป็นกลุ่มตัวเลือก ไม่ได้หมายความว่าต้องเรียนทุกวิชา",
    courseOfferingHint: "รายการนี้มาจากรายวิชาระดับปริญญาตรีที่เปิดสอนในปี 2025 ไม่ใช่รายการวิชาบังคับทั้งหมดของหลักสูตร",
    requiredCourseList: "วิชาบังคับ",
    choiceCourseList: "วิชาบังคับเลือก",
    electiveCourseList: "วิชาเลือก",
    courseListUnavailable: "ยังไม่พบรายชื่อวิชาที่อ่านได้จากเอกสารหลักสูตรที่บันทึกไว้",
    noTypedCourses: "ไม่มีรายวิชาที่มีประเภทอ้างอิงจากหลักสูตรให้แสดง",
    courseCodeNotListed: "เอกสารไม่ระบุรหัสวิชา",
    sourcePage: "หน้า",
    search: "ค้นหารหัสหรือชื่อวิชา",
    filterStatus: "กรองสถานะรายวิชา",
    allStatuses: "ทุกสถานะ",
    unmapped: "ยังไม่จัดหมวด",
    noResults: "ไม่พบรายวิชาที่ตรงกับการค้นหา",
    clearFilters: "ล้างตัวกรอง",
    openPlanner: "เพิ่มวิชาในแผนการเรียน",
    resultCount: "วิชาที่แสดง",
    notInPlan: "รายวิชาในกลุ่มที่ยังไม่อยู่ในแผน",
    overview: "ภาพรวมหน่วยกิต",
    creditHint: "ยอดนี้นับเฉพาะวิชาที่จัดเข้าหมวดหลักสูตรแล้ว วิชาที่ยังไม่จัดหมวดจะไม่นับจนกว่าจะตรวจสอบ",
    complete: "ของหน่วยกิตรวมที่เรียนจบแล้ว",
    requirements: "ตรวจข้อกำหนดการสำเร็จการศึกษา",
    requirementSummary: "ข้อกำหนดที่เสร็จแล้ว",
    noRequirements: "เอกสารที่พบยืนยันยอดหน่วยกิตรวม แต่ยังไม่ละเอียดพอสำหรับตรวจรายวิชาบังคับทุกกลุ่ม",
    groupStructureOnly: "แหล่งข้อมูลยืนยันหมวดและยอดหน่วยกิตแล้ว แต่ยังไม่พบรหัสวิชาบังคับครบทุกหมวด จัดหมวดวิชาที่อยู่ในแผนเพื่อเช็กยอดหน่วยกิตของแต่ละหมวด",
    catalogOnly: "พบหลักสูตรนี้ในบัญชีรายชื่อทางการ แต่ยังไม่พบเอกสารที่ยืนยันยอดหน่วยกิตและข้อกำหนดแบบละเอียด ระบบจึงไม่คาดเดาข้อมูล",
    source: "แหล่งข้อมูลหลักสูตร",
    officialPage: "แหล่งข้อมูลทางการ",
    curriculum: "หลักสูตรปี",
    currentCurriculum: "หลักสูตรฉบับปัจจุบัน",
    exactSource: "อ้างอิงจากเอกสารหลักสูตร",
    completedStatus: "เรียนจบแล้ว",
    inProgressStatus: "กำลังเรียน",
    plannedStatus: "อยู่ในแผน",
    missingStatus: "ยังขาด",
    creditsUnit: "หน่วยกิต",
    coursesUnit: "วิชา",
    missingCourses: "วิชาที่ยังไม่อยู่ในแผน",
    options: "รายวิชาในกลุ่ม",
    courseAudit: "ความคืบหน้ารายวิชาในโครงสร้างหลักสูตร",
    courseAuditHint: "เปิดแต่ละหมวดเพื่อดูรายวิชาและหน่วยกิตตามหลักสูตร วิชาที่ยังไม่จัดหมวดจะยังไม่ช่วยเติมยอดรวม",
    courseCount: "รายวิชาในแผน",
    targetUnconfirmed: "เอกสารยังไม่ยืนยันเกณฑ์ของกลุ่มนี้",
    courseCode: "รหัสวิชา",
    courseName: "ชื่อรายวิชา",
    courseCredits: "หน่วยกิต",
    courseGroup: "หมวดหลักสูตร",
    generalEducationCategory: "วิชาศึกษาทั่วไป",
    categoryUnavailable: "ไม่พบหมวดวิชาในหลักสูตรที่เลือก",
    yearLabel: "ปีที่",
    termLabel: "ภาคเรียน",
    courseNoMatch: "ยังไม่พบหมวดที่จับคู่ได้จากเอกสารหลักสูตร",
    noCourses: "ยังไม่มีรายวิชาในแผนการเรียน",
    groupProgress: "ความคืบหน้าหมวด",
    exclusiveRoutesHint: "เลือกหนึ่งเส้นทางเท่านั้น ไม่สามารถรวมวิชาจากหลายเส้นทางได้",
    courseStatus: "สถานะรายวิชา",
    statusHint: "เปิดชั้นปีและภาคเรียนเพื่อดูรายวิชา เลือกสถานะหรือเปลี่ยนหมวดวิชาได้ทุกเมื่อ ระบบบันทึกและนับหน่วยกิตให้อัตโนมัติ",
    statusLegend: "เขียว = เรียนจบ · ฟ้า = กำลังเรียน · ทอง = อยู่ในแผน · แดง = ยังไม่อยู่ในแผน",
    requiredCourseStatus: "สถานะรายวิชา",
    savingStatus: "กำลังบันทึกสถานะ",
    statusSaveError: "บันทึกสถานะรายวิชาไม่สำเร็จ กรุณาลองอีกครั้ง",
    addToGroup: "เพิ่มเข้าหมวดหลักสูตร",
    changeGroup: "เปลี่ยนหมวดวิชา",
    chooseGroup: "เลือกหมวดที่จะเพิ่ม",
    resetGroup: "กลับไปใช้หมวดจากหลักสูตร",
    assigningGroup: "กำลังย้ายหมวด",
    groupAssignmentSaveError: "ย้ายหมวดรายวิชาไม่สำเร็จ กรุณาลองอีกครั้ง",
    unmappedHint: "ตรวจเอกสารหลักสูตรก่อนเลือกหมวดที่รายวิชานี้เข้าเกณฑ์ เมื่อจัดหมวดแล้วจึงจะนับหน่วยกิตให้",
    setupTitle: "ตั้งค่าคณะและหลักสูตรเพื่อเริ่มตรวจความคืบหน้า",
    setupHint: "ใช้ข้อมูลจากแผนการเรียนที่บันทึกไว้โดยอัตโนมัติ ไม่ต้องสร้างแผนใหม่",
    pathwaySetupTitle: "เลือกแผนการเรียนเพื่อเริ่มตรวจความคืบหน้า",
    pathwaySetupHint: "หลักสูตรนี้มีข้อกำหนดต่างกันตามแผนที่เลือก ระบบจะใช้แผนนี้คำนวณความคืบหน้า",
    focusSetupTitle: "เลือกแนวทางการเรียนของสาขาเพื่อเริ่มตรวจความคืบหน้า",
    focusSetupHint: "หลักสูตรนี้มีแขนงหรือวิชาเน้นหนักหลายแบบ ระบบจะแสดงข้อกำหนดให้ตรงกับตัวเลือกของคุณ",
    settingsTitle: "ข้อมูลการศึกษา",
    settingsHint: "ตั้งค่าคณะและสาขาวิชา ส่วนแผนการเรียนหรือเน้นหนักเพิ่มเติมเลือกได้ในหน้ารายงาน",
    configure: "ตั้งค่าข้อมูลการศึกษา",
    configureHint: "เลือกคณะและหลักสูตรในส่วนนี้ก่อน ระบบจึงจะคำนวณรายงานได้",
    unavailable: "ยังไม่พบข้อมูลยืนยัน",
    bulkTitle: "อัปเดตสถานะเป็นกลุ่มตามปีและภาคเรียน",
    bulkHint: "เลือกสถานะแล้วกดยืนยันเพื่ออัปเดตทุกรายวิชาในภาคเรียนนั้น",
    bulkStatus: "สถานะของทุกรายวิชา",
    bulkChooseStatus: "เลือกสถานะ",
    bulkApply: "อัปเดตทั้งภาคเรียน",
    unresolvedAssignments: "รายวิชาที่ยังไม่จัดหมวดหลักสูตร",
    unresolvedHint: "หน่วยกิตเหล่านี้ยังไม่ถูกรวมในยอดสำเร็จการศึกษา โปรดตรวจเอกสารหลักสูตรและจัดเข้าหมวดที่เข้าเกณฑ์ก่อน",
    start: "เริ่มตรงนี้",
    startTitle: "บอกก่อนว่าวิชาไหนเรียนจบแล้ว",
    startHint: "เลือก “เรียนจบแล้ว” หรือ “กำลังเรียน” ให้ตรงกับแต่ละวิชา ระบบบันทึกและนับหน่วยกิตให้ทันที",
    updateCourses: "อัปเดตรายวิชาของฉัน",
    savedAutomatically: "บันทึกให้อัตโนมัติเมื่อเปลี่ยนสถานะหรือหมวดวิชา",
    checklistTab: "ภาพรวมหลักสูตร",
    coursesTab: "อัปเดตรายวิชา",
    gapsTab: "วิชาที่ยังต้องเพิ่ม",
    workspaceLabel: "เลือกสิ่งที่ต้องการทำในรายงาน",
    checklistDescription: "เช็กหน่วยกิตทีละหมวด",
    coursesDescription: "เลือกสถานะและจัดหมวดวิชา",
    gapsDescription: "ดูวิชาบังคับและตัวเลือกที่ยังขาด",
    reviewAction: "จัดหมวดวิชาที่เหลือ",
    reviewTitle: (count: number) => `${count} วิชายังไม่นับหน่วยกิต`,
    reviewHint: "เลือกหมวดให้วิชาเหล่านี้ก่อน เพื่อให้รายงานนับหน่วยกิตได้ครบ",
    reportGuide: "ใช้รายงานนี้อย่างไร",
    guideSteps: ["เช็กคณะ หลักสูตร และเน้นหนักให้ตรงกับคุณ", "เปิด “อัปเดตรายวิชา” เลือกสถานะและจัดหมวดให้วิชาที่ยังไม่จัดหมวด", "กลับมาดู “ภาพรวมหลักสูตร” แล้วเปิด “วิชาที่ยังต้องเพิ่ม” เพื่อวางแผนต่อ"],
    browseCatalog: "ค้นรายวิชาในเอกสารหลักสูตร",
    termBulk: "เปลี่ยนสถานะทั้งภาคเรียน",
    allFilters: "แสดงทุกวิชา",
    unassignedFilter: "เฉพาะวิชาที่ยังไม่จัดหมวด",
    mappedHint: "นับเฉพาะวิชาที่จัดหมวดแล้ว • “ต้องเติมในแผน” หักวิชาที่กำลังเรียนและอยู่ในแผนแล้ว",
  },
  en: {
    eyebrow: "Degree journey",
    title: "Graduation progress",
    edit: "Edit faculty and program",
    faculty: "Faculty / college",
    facultyPlaceholder: "Select a faculty or college",
    major: "Major / program",
    majorPlaceholder: "Select a major or program",
    pathway: "Pathway / route",
    pathwayPlaceholder: "Select a curriculum route",
    focus: "Focus / concentration",
    focusPlaceholder: "Select your focus or concentration",
    save: "Save academic profile",
    cancel: "Cancel",
    saving: "Saving",
    saveError: "Your academic profile could not be saved. Please try again.",
    profileHint: "Choose the real status for each course so completed, in-progress, and future credits stay accurate.",
    required: "Degree credits required",
    creditProgress: "Credit progress",
    creditProgressHint: "This percentage uses completed credits matched to a group in the selected faculty and program. Unassigned courses are not counted.",
    requirementsSatisfied: "Requirements satisfied",
    coursesNeedingReview: "Courses needing review",
    reviewBreakdown: "Courses awaiting a curriculum group",
    completed: "Completed",
    inProgress: "In progress",
    planned: "Future plan",
    remaining: "Still to plan",
    myCourses: "My courses",
    exemptedCourses: "Exempted courses",
    exemptedStatus: "Exempted",
    curriculumView: "Curriculum structure",
    courseCatalogView: "Courses in curriculum",
    courseCatalogHint: "Courses extracted from the curriculum source. Elective and choose from lists show options; students may not need every listed course.",
    courseOfferingHint: "These are undergraduate courses offered in 2025, not a complete list of courses required for the degree.",
    requiredCourseList: "Required courses",
    choiceCourseList: "Choose from these courses",
    electiveCourseList: "Elective courses",
    courseListUnavailable: "No readable course list was found in the saved curriculum source.",
    noTypedCourses: "No courses with a source-backed type are available to show.",
    courseCodeNotListed: "Course code not listed in source",
    sourcePage: "Page",
    search: "Search course code or name",
    filterStatus: "Filter course status",
    allStatuses: "All statuses",
    unmapped: "Unassigned",
    noResults: "No courses match your search",
    clearFilters: "Clear filters",
    openPlanner: "Add courses in the planner",
    resultCount: "courses shown",
    notInPlan: "Courses in this group not in your plan",
    overview: "Credit overview",
    creditHint: "Only courses matched to a group in your selected curriculum count toward this total. Unassigned courses stay out until reviewed.",
    complete: "of required credits completed",
    requirements: "Graduation requirement audit",
    requirementSummary: "requirements completed",
    noRequirements: "The available document confirms the total credits, but is not detailed enough to audit every required-course group yet.",
    groupStructureOnly: "The source confirms the curriculum groups and their credit targets, but does not list every required course code. Assign planned courses to groups to track each group’s credits.",
    catalogOnly: "This program appears in the official inventory, but no source in the collection confirms a detailed credit structure. The app will not guess it.",
    source: "Curriculum source",
    officialPage: "Official source page",
    curriculum: "Curriculum year",
    currentCurriculum: "Current curriculum",
    exactSource: "Based on the published curriculum",
    completedStatus: "Completed",
    inProgressStatus: "In progress",
    plannedStatus: "In your plan",
    missingStatus: "Missing",
    creditsUnit: "credits",
    coursesUnit: "courses",
    missingCourses: "Courses not yet in the plan",
    options: "Courses in this group",
    courseAudit: "Course-by-course curriculum progress",
    courseAuditHint: "Expand a group to see its courses and credit target. Unassigned course credits do not count toward the degree total.",
    courseCount: "courses in plan",
    targetUnconfirmed: "Requirement target not confirmed by the source",
    courseCode: "Course",
    courseName: "Course name",
    courseCredits: "Credits",
    courseGroup: "Curriculum group",
    generalEducationCategory: "General Education",
    categoryUnavailable: "No category is listed in the selected curriculum",
    yearLabel: "Year",
    termLabel: "Term",
    courseNoMatch: "No matching curriculum group was found in the available source.",
    noCourses: "No courses have been added to the study plan yet.",
    groupProgress: "Group progress",
    exclusiveRoutesHint: "Choose one route. Courses from different routes cannot be combined.",
    courseStatus: "Course status",
    statusHint: "Open a study year and term, then set course statuses or change their groups at any time. Changes save automatically and update the credit totals immediately.",
    statusLegend: "Green = completed · blue = in progress · gold = planned · red = not in your plan",
    requiredCourseStatus: "Course status",
    savingStatus: "Saving status",
    statusSaveError: "The course status could not be saved. Please try again.",
    addToGroup: "Add to curriculum group",
    changeGroup: "Change course group",
    chooseGroup: "Choose a group",
    resetGroup: "Reset to curriculum match",
    assigningGroup: "Moving course",
    groupAssignmentSaveError: "The course could not be moved. Please try again.",
    unmappedHint: "Check the curriculum source, then assign this course only to a group whose rules accept it. The credits count after the course is assigned.",
    setupTitle: "Choose your faculty and program to start tracking",
    setupHint: "This reads your existing study plan automatically. There is no second planner to maintain.",
    pathwaySetupTitle: "Choose a curriculum route to start tracking",
    pathwaySetupHint: "This program has different requirements by route. Choose the route that matches your curriculum.",
    focusSetupTitle: "Choose your program focus to start tracking",
    focusSetupHint: "This program publishes multiple emphasis or concentration options. Choose the one you are pursuing so the audit matches your curriculum.",
    settingsTitle: "Academic profile",
    settingsHint: "Set your faculty and major here. Choose a route or focus from the report page when needed.",
    configure: "Configure academic profile",
    configureHint: "Choose your faculty and program here before the report can calculate your progress.",
    unavailable: "Not verified yet",
    bulkTitle: "Bulk status updates by study year and term",
    bulkHint: "Choose a status and apply it to every course in that term.",
    bulkStatus: "Status for every course",
    bulkChooseStatus: "Choose a status",
    bulkApply: "Apply to this term",
    unresolvedAssignments: "Unresolved curriculum assignments",
    unresolvedHint: "These credits are excluded from degree progress until each course is matched to an eligible curriculum group. Check the source before assigning.",
    start: "Start here",
    startTitle: "Tell us which courses you’ve completed",
    startHint: "Set each course to “Completed”, “In progress”, or “In your plan”. Your progress saves and updates automatically.",
    updateCourses: "Update my courses",
    savedAutomatically: "Status and group changes save automatically",
    checklistTab: "Curriculum overview",
    coursesTab: "Update courses",
    gapsTab: "What to take next",
    workspaceLabel: "Choose a report task",
    checklistDescription: "Check credits by group",
    coursesDescription: "Set statuses and course groups",
    gapsDescription: "Find missing courses and options",
    reviewAction: "Assign remaining courses",
    reviewTitle: (count: number) => `${count} ${count === 1 ? "course is" : "courses are"} not counted yet`,
    reviewHint: "Assign these courses to eligible groups so their credits can count toward your degree.",
    reportGuide: "How to use this report",
    guideSteps: ["Check that your faculty, program, and concentration are correct.", "Open “Update courses” to set course statuses and assign any unassigned courses.", "Return to “Curriculum overview”, then use “What to take next” to plan the remaining courses."],
    browseCatalog: "Search courses in the curriculum source",
    termBulk: "Change an entire term’s status",
    allFilters: "Show all courses",
    unassignedFilter: "Unassigned courses only",
    mappedHint: "Only assigned courses count. “Still to plan” already subtracts in-progress and planned courses.",
  },
};

function profileSignature(profile: AcademicProfile) {
  return [profile.facultyId, profile.majorId, profile.pathwayId, profile.focusId ?? null, profile.currentPlanYear, profile.currentPlanTerm].join(":");
}

function findCurriculumProgram(programs: CurriculumProgram[], programId: string | null) {
  return programs.find((program) => program.id === programId) ?? null;
}

function normalizeProfile(profile: AcademicProfile, programs: CurriculumProgram[]): AcademicProfile {
  const program = findCurriculumProgram(programs, profile.majorId);
  if (!program || program.facultyId !== profile.facultyId) {
    return { ...profile, majorId: null, pathwayId: null, focusId: null };
  }
  if (program.pathways.length > 0 && !findCurriculumPathway(program, profile.pathwayId)) {
    return { ...profile, pathwayId: null, focusId: null };
  }
  const focusOptions = focusOptionsForProgram(program, profile.pathwayId);
  if (focusOptions.length && !findCurriculumFocusOption(program, profile.focusId ?? null, profile.pathwayId)) {
    return { ...profile, focusId: null };
  }
  if (!focusOptions.length && profile.focusId) {
    return { ...profile, focusId: null };
  }
  return profile;
}

function requirementStatusLabel(status: RequirementProgressStatus, language: Language) {
  const labels = copy[language];
  if (status === "completed") return labels.completedStatus;
  if (status === "in-progress") return labels.inProgressStatus;
  if (status === "planned") return labels.plannedStatus;
  return labels.missingStatus;
}

function focusOptionDescription(option: NonNullable<ReturnType<typeof findCurriculumFocusOption>>, language: Language) {
  const preferred = language === "th" ? option.descriptionTh : option.descriptionEn;
  const fallback = language === "th" ? option.descriptionEn : option.descriptionTh;
  return preferred || fallback || "";
}

function programOptionName(
  program: NonNullable<ReturnType<typeof findCurriculumProgram>>,
  programs: CurriculumProgram[],
  language: Language,
) {
  const specialPattern = /\s*\(โครงการพิเศษ\)/gu;
  const programNameForComparison = (value: string) => value.replace(specialPattern, "").replace(/\s+/g, " ").trim().toLocaleLowerCase();
  const matchesProgramName = (left: string, right: string) => {
    const normalizedLeft = programNameForComparison(left);
    return normalizedLeft.length > 0 && normalizedLeft === programNameForComparison(right);
  };
  const isSpecial = /โครงการพิเศษ|special program/i.test(`${program.nameTh} ${program.nameEn}`);
  const hasSiblingProgram = programs.some((candidate) => candidate.id !== program.id && (
    matchesProgramName(candidate.nameTh, program.nameTh)
    || matchesProgramName(candidate.nameEn, program.nameEn)
  ));
  const name = programName(program, language).replace(specialPattern, "").replace(/\s+/g, " ").trim();
  if (!isSpecial && !hasSiblingProgram) return name;
  const kind = isSpecial
    ? language === "th" ? "โครงการพิเศษ" : "Special program"
    : language === "th" ? "โครงการปกติ" : "Regular program";
  return `${name} · ${kind}`;
}

function RequirementIcon({ status }: { status: RequirementProgressStatus }) {
  if (status === "completed") return <CheckCircle2 aria-hidden="true" size={18} />;
  if (status === "in-progress") return <Clock3 aria-hidden="true" size={18} />;
  if (status === "planned") return <BookOpenCheck aria-hidden="true" size={18} />;
  return <CircleDashed aria-hidden="true" size={18} />;
}

function CourseStatusIcon({ status }: { status: CourseProgressStatus }) {
  return <RequirementIcon status={status} />;
}

function requirementCodeClass(status: CourseProgressStatus | undefined) {
  if (status === "completed") return reportStyles.requirementCodeCompleted;
  if (status === "in-progress") return reportStyles.requirementCodeInProgress;
  if (status === "planned") return reportStyles.requirementCodePlanned;
  return "";
}

function RequirementRow({ language, requirement }: { language: Language; requirement: RequirementProgress }) {
  const labels = copy[language];
  const name = language === "th" ? requirement.nameTh : requirement.nameEn;
  const requiredAmounts = [
    requirement.requiredCredits !== undefined ? `${requirement.requiredCredits} ${labels.creditsUnit}` : null,
    requirement.requiredCourses !== undefined
      ? `${requirement.requiredCourses} ${labels.coursesUnit}`
      : requirement.type === "courses" ? `${requirement.courseCodes?.length ?? 0} ${labels.coursesUnit}` : null,
  ].filter(Boolean);
  const requiredAmount = requiredAmounts.join(" · ")
    || (requirement.type === "credits" ? `0 ${labels.creditsUnit}` : `0 ${labels.coursesUnit}`);
  const isChoiceGroup = requirement.type === "courses"
    && (requirement.requiredCourses ?? requirement.courseCodes?.length ?? 0) < (requirement.courseCodes?.length ?? 0);

  return (
    <li className={`${reportStyles.requirementRow} ${reportStyles[`requirement-${requirement.status}`]}`}>
      <span className={reportStyles.requirementIcon}><RequirementIcon status={requirement.status} /></span>
      <div>
        <div className={reportStyles.requirementHeading}>
          <strong>{name}</strong>
          <span>{requirementStatusLabel(requirement.status, language)}</span>
        </div>
        <small>{requiredAmount}</small>
        {requirement.type === "credits" && (
          <div className={reportStyles.requirementCreditLine}>
            <span>{labels.completed} {requirement.completedCredits}</span>
            {!!requirement.inProgressCredits && <span>{labels.inProgress} {requirement.inProgressCredits}</span>}
            {!!requirement.plannedCredits && <span>{labels.planned} {requirement.plannedCredits}</span>}
          </div>
        )}
        {requirement.type === "courses" && (requirement.courseCodes?.length || requirement.missingCourseCodes.length) ? (
          <div className={reportStyles.requirementCodes}>
            <span>{isChoiceGroup ? labels.options : labels.requiredCourseStatus}</span>
            <div>
              {(requirement.courseCodes?.length ? requirement.courseCodes : requirement.missingCourseCodes).map((code) => {
                const normalizedCode = normalizeCourseCode(code);
                const status = requirement.courseStatusByCode[normalizedCode];
                const statusLabel = status ? requirementStatusLabel(status, language) : labels.missingStatus;
                return (
                <b
                  aria-label={`${code} — ${statusLabel}`}
                  className={`${status ? reportStyles.requirementCodeMatched : ""} ${requirementCodeClass(status)}`}
                  key={code}
                  title={statusLabel}
                >
                  {status && <CourseStatusIcon status={status} />}
                  {code}
                </b>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function courseDisplayName(course: PlannedCourseProgress["course"], language: Language) {
  const preferred = language === "th" ? course.nameTh : course.nameEn;
  const fallback = language === "th" ? course.nameEn : course.nameTh;
  return preferred || fallback || course.code;
}

function isGeneralEducationGroup(group: string) {
  return /general\s+education|วิชาศึกษาทั่วไป|global awareness and social literacy|aesthetics and communication skills|mathematics, science and technology|well-being and future skills|social services and experiential learning|หมวด\s*(?:ความเท่าทันโลก|สุนทรียะ|คณิตศาสตร์|สุขภาวะ|บริการสังคม)/i.test(group);
}

function displayCurriculumGroup(group: string, language: Language) {
  const cleaned = group.trim().replace(/^\s*\d+(?:\.\d+)*[.)]?\s*/, "");
  if (isGeneralEducationGroup(cleaned)) {
    const area = cleaned
      .replace(/general\s+education|วิชาศึกษาทั่วไป/gi, "")
      .replace(/\b\d+\s*(?:courses?|credits?)\b/gi, " ")
      .replace(/\b\d+\b/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s·:—-]+/, "")
      .trim();
    return area ? `${copy[language].generalEducationCategory} · ${area}` : copy[language].generalEducationCategory;
  }
  return cleaned;
}

function curriculumCategoryForCourse(
  record: PlannedCourseProgress,
  courseList: CurriculumCourseList | null,
  language: Language,
) {
  const labels = copy[language];
  const courseCode = normalizeCourseCode(record.code);
  const sourceCourses = courseList?.courses.filter((course) =>
    course.category !== "listed" && course.code && normalizeCourseCode(course.code) === courseCode,
  ) ?? [];
  const sourceCategories = [...new Set(sourceCourses.map((course) => {
    const localizedGroup = language === "th"
      ? course.groupTh?.trim() || course.groupEn?.trim()
      : course.groupEn?.trim() || course.groupTh?.trim();
    return localizedGroup
      ? displayCurriculumGroup(localizedGroup, language)
      : course.majorHeading?.trim() || courseCategoryLabel(course.category, language);
  }).filter(Boolean))];

  if (sourceCategories.length) return sourceCategories.join(" · ");

  const groups = record.groupPath.filter((group) => !group.isFallback);
  const generalEducationGroup = [...groups].reverse().find((group) =>
    isGeneralEducationGroup(`${group.nameEn} ${group.nameTh}`),
  );
  if (generalEducationGroup) {
    const name = language === "th" ? generalEducationGroup.nameTh : generalEducationGroup.nameEn;
    return displayCurriculumGroup(name, language);
  }

  const matchedGroup = [...groups].reverse().find((group) => {
    const name = language === "th" ? group.nameTh : group.nameEn;
    return Boolean(name?.trim());
  });
  if (matchedGroup) {
    const name = language === "th" ? matchedGroup.nameTh : matchedGroup.nameEn;
    return displayCurriculumGroup(name, language);
  }

  return labels.categoryUnavailable;
}

function GroupProgressHeader({ language, group }: { language: Language; group: RequirementGroupProgress }) {
  const labels = copy[language];
  const name = language === "th" ? group.nameTh : group.nameEn;
  const displayName = group.isFallback ? `${name} · ${labels.courseGroup}` : name;
  const targetUnconfirmed = group.isSelectablePool && group.targetUnconfirmed;
  const requiredCourseCount = group.requiredCourses ?? (group.requiredCredits ? undefined : group.courseCodes?.length);
  const scheduledCredits = group.completedCredits + group.inProgressCredits + group.plannedCredits;
  const required = targetUnconfirmed ? labels.targetUnconfirmed : [
    group.requiredCredits ? `${scheduledCredits}/${group.requiredCredits} ${labels.creditsUnit}` : null,
    requiredCourseCount ? `${group.matchedCourseCodes.length}/${requiredCourseCount} ${labels.coursesUnit}` : null,
  ].filter(Boolean).join(" · ") || `${group.matchedCourseCodes.length} ${labels.coursesUnit}`;
  return (
    <span className={reportStyles.courseGroupHeader}>
      {!targetUnconfirmed && (
        <span className={`${reportStyles.requirementIcon} ${reportStyles[`requirement-${group.status}`]}`}>
          <RequirementIcon status={group.status} />
        </span>
      )}
      <span className={reportStyles.courseGroupHeading}>
        <strong>{displayName}</strong>
        <small>{required}</small>
      </span>
      {!targetUnconfirmed && (
        <span className={`${reportStyles.courseGroupStatus} ${reportStyles[`requirement-${group.status}`]}`}>
          {requirementStatusLabel(group.status, language)}
        </span>
      )}
    </span>
  );
}

function missingGroupCourseCodes(group: RequirementGroupProgress) {
  if (group.isSelectablePool) return [];
  const matched = new Set([
    ...group.matchedCourseCodes,
    ...group.courses.map((record) => normalizeCourseCode(record.code)),
  ]);
  return [...new Set((group.courseCodes ?? []).map(normalizeCourseCode))]
    .filter((code) => code && !matched.has(code));
}

type CourseGroupOption = {
  value: string;
  label: string;
  courseCodes?: string[];
  coursePrefixes?: string[];
};

function flattenCourseGroupOptions(
  groups: RequirementGroupProgress[],
  language: Language,
  parentNames: string[] = [],
): CourseGroupOption[] {
  return groups.flatMap((group) => {
    if (group.id === "unmapped-courses") return [];
    const name = language === "th" ? group.nameTh : group.nameEn;
    const path = [...parentNames, name].filter(Boolean);
    return [
      {
        value: group.id,
        label: path.join(" / "),
        ...(group.courseCodes?.length ? { courseCodes: group.courseCodes } : {}),
        ...(group.coursePrefixes?.length ? { coursePrefixes: group.coursePrefixes } : {}),
      },
      ...flattenCourseGroupOptions(group.childGroups, language, path),
    ];
  });
}

export function CourseProgressRow({
  curriculumCategory,
  groupAssignmentOptions,
  language,
  onAssignCourse,
  onStatusChange,
  programLabel,
  record,
  saving,
  savingAny,
  assigning,
  popupLayer = "viewport",
}: {
  curriculumCategory?: string;
  groupAssignmentOptions?: CourseGroupOption[];
  language: Language;
  onAssignCourse?: (code: string, groupId: string) => void;
  onStatusChange: (code: string, status: CourseProgressStatus) => void;
  programLabel?: string;
  record: PlannedCourseProgress;
  saving: boolean;
  savingAny: boolean;
  assigning?: boolean;
  popupLayer?: "inline" | "viewport";
}) {
  const labels = copy[language];
  const normalizedCode = normalizeCourseCode(record.code);
  const eligibleGroupAssignmentOptions = groupAssignmentOptions?.filter((option) => {
    const hasCodeRules = Boolean(option.courseCodes?.length || option.coursePrefixes?.length);
    if (!hasCodeRules) return true;
    return Boolean(option.courseCodes?.some((code) => normalizeCourseCode(code) === normalizedCode)
      || option.coursePrefixes?.some((prefix) => normalizedCode.startsWith(normalizeCourseCode(prefix))));
  }) ?? [];
  const path = record.groupPath
    .map((group) => language === "th" ? group.nameTh : group.nameEn)
    .join(" / ");
  return (
    <li className={reportStyles.courseAuditRow}>
      <div className={reportStyles.courseAuditCourse}>
        <code>{record.code}</code>
        <div>
          <strong>{courseDisplayName(record.course, language)}</strong>
          {eligibleGroupAssignmentOptions.length > 0 && onAssignCourse ? (
            <div className={reportStyles.courseGroupEditor}>
              <span>{record.primaryGroupId ? labels.changeGroup : labels.addToGroup}</span>
              <CustomSelect
                aria-label={`${record.code} — ${record.primaryGroupId ? labels.changeGroup : labels.addToGroup}`}
                disabled={savingAny || assigning === true}
                onChange={(groupId) => onAssignCourse(record.code, groupId)}
                options={[
                  { value: "", label: record.primaryGroupId ? labels.resetGroup : labels.chooseGroup },
                  ...eligibleGroupAssignmentOptions,
                ]}
                popupClassName={reportStyles.courseGroupAssignPopup}
                popupLayer={popupLayer}
                triggerClassName={reportStyles.courseGroupAssignTrigger}
                value={record.primaryGroupId ?? ""}
              />
              {assigning && <small role="status">{labels.assigningGroup}</small>}
            </div>
          ) : curriculumCategory ? (
            <small className={reportStyles.courseProgramCategory}>
              <b title={programLabel}>{curriculumCategory}</b>
            </small>
          ) : (
            <small>{labels.courseGroup}: {path || labels.courseNoMatch}</small>
          )}
        </div>
      </div>
      <span className={reportStyles.courseAuditCredits}>{record.credits} {labels.creditsUnit}</span>
      <div className={`${reportStyles.courseAuditStatus} ${reportStyles[`requirement-${record.status}`]}`}>
        <CourseStatusIcon status={record.status} />
        {record.source === "exemption" ? (
          <span aria-label={`${record.code} — ${labels.courseStatus}`} className={reportStyles.exemptedCourseBadge}>
            {labels.exemptedStatus}
          </span>
        ) : (
          <CustomSelect<CourseProgressStatus>
            aria-label={`${record.code} — ${labels.courseStatus}`}
            disabled={savingAny}
            onChange={(status) => onStatusChange(record.code, status)}
            options={[
              { value: "completed", label: labels.completedStatus },
              { value: "in-progress", label: labels.inProgressStatus },
              { value: "planned", label: labels.plannedStatus },
            ]}
            popupClassName={reportStyles.courseStatusPopup}
            popupLayer={popupLayer}
            triggerClassName={reportStyles.courseStatusSelectTrigger}
            value={record.status}
          />
        )}
        {saving && <small className={reportStyles.courseStatusSaving}>{labels.savingStatus}</small>}
      </div>
    </li>
  );
}

function CourseGroupNode({
  assigningCourseCode,
  assignableGroups,
  group,
  language,
  onAssignCourse,
  onStatusChange,
  savingCourseCode,
}: {
  assigningCourseCode: string | null;
  assignableGroups: CourseGroupOption[];
  group: RequirementGroupProgress;
  language: Language;
  onAssignCourse: (code: string, groupId: string) => void;
  onStatusChange: (code: string, status: CourseProgressStatus) => void;
  savingCourseCode: string | null;
}) {
  const labels = copy[language];
  const missingCourseCodes = missingGroupCourseCodes(group);
  return (
    <li className={reportStyles.courseGroupNode}>
      <details open={group.matchedCourseCodes.length > 0}>
      <summary className={reportStyles.groupToggle}>
        <GroupProgressHeader group={group} language={language} />
        <ChevronDown aria-hidden="true" size={18} className={reportStyles.chevron} />
      </summary>
      {group.id === "unmapped-courses" && group.courses.length > 0 && (
        <p className={reportStyles.courseGroupAssignmentHint}>{labels.unmappedHint}</p>
      )}
      {Boolean(group.exclusiveCourseGroups?.length) && (
        <p className={reportStyles.courseGroupAssignmentHint}>{labels.exclusiveRoutesHint}</p>
      )}
      {group.courses.length > 0 && (
        <ul className={reportStyles.courseAuditList} aria-label={`${labels.courseName}: ${language === "th" ? group.nameTh : group.nameEn}`}>
          {group.courses.map((record) => (
            <CourseProgressRow
              key={record.code}
              groupAssignmentOptions={assignableGroups}
              language={language}
              onAssignCourse={onAssignCourse}
              onStatusChange={onStatusChange}
              record={record}
              saving={savingCourseCode === record.code}
              savingAny={savingCourseCode !== null || assigningCourseCode !== null}
              assigning={assigningCourseCode === record.code}
            />
          ))}
        </ul>
      )}
      {group.childGroups.length > 0 && (
        <ul className={reportStyles.courseGroupChildren}>
          {group.childGroups.map((child) => (
            <CourseGroupNode
              key={child.id}
              assigningCourseCode={assigningCourseCode}
              assignableGroups={assignableGroups}
              group={child}
              language={language}
              onAssignCourse={onAssignCourse}
              onStatusChange={onStatusChange}
              savingCourseCode={savingCourseCode}
            />
          ))}
        </ul>
      )}
      {missingCourseCodes.length > 0 && group.childGroups.length === 0 && (
        <details className={reportStyles.missingDisclosure}>
          <summary>{labels.notInPlan} <b>{missingCourseCodes.length}</b><ChevronDown aria-hidden="true" size={16} /></summary>
        <ul
          aria-label={`${labels.notInPlan}: ${language === "th" ? group.nameTh : group.nameEn}`}
          className={reportStyles.courseMissingList}
        >
          {missingCourseCodes.map((code) => (
            <li key={code}>
              <span className={reportStyles.courseMissingCode}><CircleDashed aria-hidden="true" size={14} />{code}</span>
            </li>
          ))}
        </ul>
        </details>
      )}
      </details>
      {group.courses.length === 0 && group.childGroups.length === 0 && missingCourseCodes.length === 0 && (
        <p className={reportStyles.courseGroupEmpty}>{labels.missingCourses}</p>
      )}
    </li>
  );
}

function courseCategoryLabel(category: CurriculumCourse["category"], language: Language) {
  const labels = copy[language];
  switch (category) {
    case "required": return labels.requiredCourseList;
    case "choice": return labels.choiceCourseList;
    case "elective": return labels.electiveCourseList;
    default: return labels.categoryUnavailable;
  }
}

function CurriculumCourseRow({ course, language }: { course: CurriculumCourse; language: Language }) {
  const labels = copy[language];
  const title = language === "th"
    ? course.nameTh || course.nameEn || course.code || ""
    : course.nameEn || course.nameTh || course.code || "";
  const alternateTitle = language === "th" ? course.nameEn : course.nameTh;
  return (
    <li className={reportStyles.courseCatalogRow}>
      <div className={reportStyles.courseCatalogName}>
        {course.code ? <code>{course.code}</code> : <small>{labels.courseCodeNotListed}</small>}
        <div>
          <strong>{title}</strong>
          {alternateTitle && alternateTitle !== title && <small>{alternateTitle}</small>}
        </div>
      </div>
      <span className={reportStyles.courseCatalogCredits}>
        {course.credits === null ? "—" : `${course.credits} ${labels.creditsUnit}`}
      </span>
      {course.page > 0 && <span className={reportStyles.courseCatalogPage}>{labels.sourcePage} {course.page}</span>}
    </li>
  );
}

function CurriculumCourseCatalog({
  courseList,
  language,
  sourceHref,
  query,
  onQueryChange,
  onClear,
}: {
  courseList: CurriculumCourseList | null;
  language: Language;
  sourceHref: string | null;
  query: string;
  onQueryChange: (value: string) => void;
  onClear: () => void;
}) {
  const labels = copy[language];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const allCourses = courseList?.courses.filter((course) => course.category !== "listed") ?? [];
  const sourceCourseCount = courseList?.courses.length ?? 0;
  const visibleCourses = allCourses.filter((course) => !normalizedQuery
    || `${course.code ?? ""} ${course.nameTh ?? ""} ${course.nameEn ?? ""} ${course.groupTh ?? ""} ${course.groupEn ?? ""} ${course.majorHeading ?? ""}`
      .toLocaleLowerCase().includes(normalizedQuery)
    || normalizeCourseCode(course.code ?? "").toLocaleLowerCase().includes(normalizedQuery.replace(/\s/g, "")));
  const groups = new Map<string, { title: string; courses: CurriculumCourse[] }>();
  for (const course of visibleCourses) {
    const fallback = courseCategoryLabel(course.category, language);
    const sourceGroup = language === "th"
      ? course.groupTh || course.groupEn
      : course.groupEn || course.groupTh;
    const title = [sourceGroup || fallback, course.majorHeading].filter(Boolean).join(" · ");
    const key = `${course.category}:${course.majorHeading ?? ""}:${title}`;
    const group = groups.get(key) ?? { title, courses: [] };
    group.courses.push(course);
    groups.set(key, group);
  }

  return (
    <>
      <div className={reportStyles.courseCatalogIntro}>
        <p>{courseList?.sourceKind === "course-offering" ? labels.courseOfferingHint : labels.courseCatalogHint}</p>
        {sourceHref && <a href={sourceHref} rel="noreferrer" target="_blank">{labels.source}<ExternalLink aria-hidden="true" size={12} /></a>}
      </div>
      <div className={reportStyles.toolbar}>
        <label className={reportStyles.searchField}>
          <Search aria-hidden="true" size={18} />
          <input aria-label={labels.search} placeholder={labels.search} type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} />
        </label>
      </div>
      <div className={reportStyles.resultsMeta}>
        <span role="status">{visibleCourses.length} / {allCourses.length} {labels.resultCount}</span>
        {query && <button type="button" onClick={onClear}>{labels.clearFilters}</button>}
      </div>
      {groups.size ? (
        <ul className={reportStyles.courseCatalogGroups}>
          {[...groups].map(([key, group]) => (
            <li key={key}>
              <details open>
                <summary className={reportStyles.courseCatalogGroupHeader}>
                  <strong>{group.title}</strong>
                  <span>{group.courses.length} {labels.coursesUnit}</span>
                  <ChevronDown aria-hidden="true" size={17} className={reportStyles.chevron} />
                </summary>
                <ul className={reportStyles.courseCatalogRows}>
                  {group.courses.map((course, index) => (
                    <CurriculumCourseRow key={`${course.code ?? course.nameEn ?? course.nameTh}-${course.page}-${index}`} course={course} language={language} />
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <div className={reportStyles.emptyState}>
          <BookOpenCheck aria-hidden="true" size={26} />
          <strong>{allCourses.length ? labels.noResults : sourceCourseCount ? labels.noTypedCourses : labels.courseListUnavailable}</strong>
          {allCourses.length ? <button type="button" onClick={onClear}>{labels.clearFilters}</button>
            : sourceHref && <a href={sourceHref} rel="noreferrer" target="_blank">{labels.officialPage}<ExternalLink aria-hidden="true" size={12} /></a>}
        </div>
      )}
    </>
  );
}

function CourseProgressAudit({
  assignableGroups,
  assigningCourseCode,
  courseList,
  groups,
  language,
  onAssignCourse,
  onBulkStatusChange,
  onStatusChange,
  programLabel,
  savingCourseCode,
  statusError,
  records,
  sourceHref,
  initialStatus = "all",
  standalone = false,
}: {
  assignableGroups: CourseGroupOption[];
  assigningCourseCode: string | null;
  courseList: CurriculumCourseList | null;
  groups: RequirementGroupProgress[];
  language: Language;
  onAssignCourse: (code: string, groupId: string) => void;
  onBulkStatusChange: (codes: string[], status: CourseProgressStatus) => void;
  onStatusChange: (code: string, status: CourseProgressStatus) => void;
  programLabel: string;
  savingCourseCode: string | null;
  statusError: string;
  records: PlannedCourseProgress[];
  sourceHref: string | null;
  initialStatus?: "all" | "unmapped";
  standalone?: boolean;
}) {
  const labels = copy[language];
  const [view, setView] = useState<"courses" | "curriculum" | "catalog">("courses");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>(initialStatus);
  const [bulkStatuses, setBulkStatuses] = useState<Record<string, CourseProgressStatus | "">>({});
  const [expandedTerms, setExpandedTerms] = useState<Record<string, boolean>>({});
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleRecords = records.filter((record) => {
    const matchesQuery = !normalizedQuery
      || `${record.code} ${record.course.nameTh} ${record.course.nameEn}`.toLocaleLowerCase().includes(normalizedQuery)
      || normalizeCourseCode(record.code).toLocaleLowerCase().includes(normalizedQuery.replace(/\s/g, ""));
    return matchesQuery && (status === "all" || (status === "unmapped" ? record.primaryGroupId === null : record.status === status));
  });
  const visibleExemptions = visibleRecords.filter((record) => record.source === "exemption");
  const visiblePlannedRecords = visibleRecords.filter((record) => record.source !== "exemption");
  const curriculumCategories = useMemo(() => new Map(records.map((record) => [
    normalizeCourseCode(record.code),
    curriculumCategoryForCourse(record, courseList, language),
  ])), [courseList, language, records]);
  const filters = [
    { value: "all", label: labels.allStatuses },
    { value: "completed", label: labels.completed },
    { value: "in-progress", label: labels.inProgress },
    { value: "planned", label: labels.planned },
    { value: "unmapped", label: labels.unmapped },
  ];
  const termGroups = Array.from(records
    .filter((record) => record.source === "plan")
    .reduce((groupsByTerm, record) => {
      const key = `${record.course.planYear}:${record.course.planTerm}`;
      const current = groupsByTerm.get(key) ?? { key, year: record.course.planYear, term: record.course.planTerm, records: [] as PlannedCourseProgress[] };
      current.records.push(record);
      groupsByTerm.set(key, current);
      return groupsByTerm;
    }, new Map<string, { key: string; year: number; term: StudyTerm; records: PlannedCourseProgress[] }>())
    .values());
  const visibleTermGroups = Array.from(visiblePlannedRecords.reduce((groupsByTerm, record) => {
    const key = `${record.course.planYear}:${record.course.planTerm}`;
    const current = groupsByTerm.get(key) ?? {
      key,
      year: record.course.planYear,
      term: record.course.planTerm,
      records: [] as PlannedCourseProgress[],
    };
    current.records.push(record);
    groupsByTerm.set(key, current);
    return groupsByTerm;
  }, new Map<string, { key: string; year: number; term: StudyTerm; records: PlannedCourseProgress[] }>()).values())
    .sort((left, right) => left.year - right.year || left.term - right.term);
  const visibleYearGroups = Array.from(visibleTermGroups.reduce((groupsByYear, group) => {
    const current = groupsByYear.get(group.year) ?? { year: group.year, terms: [] as typeof visibleTermGroups };
    current.terms.push(group);
    groupsByYear.set(group.year, current);
    return groupsByYear;
  }, new Map<number, { year: number; terms: typeof visibleTermGroups }>()).values());
  return (
    <section id="report-courses" className={reportStyles.courseProgressAudit} aria-label={labels.courseAudit}>
      <div className={reportStyles.workspaceHeader}>
        {standalone ? <div className={reportStyles.courseWorkspaceTitle}><h2>{labels.myCourses}</h2><small>{labels.savedAutomatically}</small></div> : (
        <MotionTabList className={reportStyles.viewSwitch} indicatorClassName={reportStyles.viewIndicator} role="group" aria-label={labels.courseAudit} value={view}>
          <button type="button" aria-pressed={view === "courses"} onClick={() => setView("courses")}>{labels.myCourses}<span>{records.length}</span></button>
          <button type="button" aria-pressed={view === "curriculum"} onClick={() => setView("curriculum")}><BookOpenCheck aria-hidden="true" size={17} />{labels.curriculumView}</button>
          <button type="button" aria-pressed={view === "catalog"} onClick={() => setView("catalog")}><BookOpenCheck aria-hidden="true" size={17} />{labels.courseCatalogView}<span>{courseList?.courses.length ?? 0}</span></button>
        </MotionTabList>
        )}
        <Link href="/" className={reportStyles.plannerLink}>{labels.openPlanner} ↗</Link>
      </div>
      {view !== "catalog" && <p className={reportStyles.courseProgressHint}>{view === "courses" ? labels.statusHint : labels.courseAuditHint}</p>}
      {statusError && <p aria-live="assertive" className={reportStyles.courseStatusError} role="alert">{statusError}</p>}
      {view === "catalog" ? (
        <CurriculumCourseCatalog
          courseList={courseList}
          language={language}
          sourceHref={sourceHref}
          query={query}
          onQueryChange={setQuery}
          onClear={() => setQuery("")}
        />
      ) : view === "courses" ? (
        <>
          <div className={reportStyles.quickFilters} role="group" aria-label={labels.filterStatus}>
            <button aria-pressed={status === "all"} onClick={() => { setQuery(""); setStatus("all"); }} type="button">{labels.allFilters}</button>
            <button aria-pressed={status === "unmapped"} onClick={() => { setQuery(""); setStatus("unmapped"); }} type="button">{labels.unassignedFilter}<span>{records.filter((record) => record.primaryGroupId === null).length}</span></button>
          </div>
          <div className={reportStyles.toolbar}>
            <label className={reportStyles.searchField}>
              <Search aria-hidden="true" size={18} />
              <input aria-label={labels.search} placeholder={labels.search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <div className={reportStyles.statusFilter}>
              <CustomSelect
                aria-label={labels.filterStatus}
                onChange={setStatus}
                options={filters}
                popupClassName={reportStyles.reportSelectPopup}
                popupLayer="viewport"
                triggerClassName={reportStyles.filterSelectTrigger}
                value={status}
              />
            </div>
          </div>
          <div className={reportStyles.resultsMeta}>
            <span role="status">{visibleRecords.length} / {records.length} {labels.resultCount}</span>
            {(query || status !== "all") && <button type="button" onClick={() => { setQuery(""); setStatus("all"); }}>{labels.clearFilters}</button>}
          </div>
          {termGroups.length > 0 && (
            <details className={reportStyles.bulkStatusSection}>
              <summary>{labels.termBulk}<ChevronDown aria-hidden="true" size={16} /></summary>
              <section aria-label={labels.bulkTitle}>
              <div>
                <h3>{labels.bulkTitle}</h3>
                <p>{labels.bulkHint}</p>
              </div>
              <ul>
                {termGroups.map((group) => (
                  <li key={group.key}>
                    <strong>{language === "th" ? `ปีที่ ${group.year} · ภาคเรียน ${group.term}` : `Year ${group.year} · Term ${group.term}`}</strong>
                    <small>{group.records.length} {labels.coursesUnit}</small>
                    <CustomSelect<CourseProgressStatus | "">
                      aria-label={`${labels.bulkStatus} · ${group.year}-${group.term}`}
                      disabled={savingCourseCode !== null || assigningCourseCode !== null}
                      onChange={(value) => setBulkStatuses((current) => ({ ...current, [group.key]: value }))}
                      options={[
                        { value: "", label: labels.bulkChooseStatus },
                        { value: "completed", label: labels.completedStatus },
                        { value: "in-progress", label: labels.inProgressStatus },
                        { value: "planned", label: labels.plannedStatus },
                      ]}
                      popupClassName={reportStyles.reportSelectPopup}
                      popupLayer="viewport"
                      triggerClassName={reportStyles.bulkSelectTrigger}
                      value={bulkStatuses[group.key] ?? ""}
                    />
                    <button
                      disabled={savingCourseCode !== null || assigningCourseCode !== null || !bulkStatuses[group.key]}
                      onClick={() => {
                        const nextStatus = bulkStatuses[group.key];
                        if (!nextStatus) return;
                        onBulkStatusChange(group.records.map((record) => record.code), nextStatus);
                      }}
                      type="button"
                    >{labels.bulkApply}</button>
                  </li>
                ))}
              </ul>
              </section>
            </details>
          )}
          {visibleRecords.length ? (
            <>
              {visibleYearGroups.length > 0 && <section className={reportStyles.courseYearGroups} aria-label={labels.myCourses}>
                {visibleYearGroups.map((yearGroup) => (
                <section className={reportStyles.courseYearGroup} key={yearGroup.year}>
                  <header className={reportStyles.courseYearHeading}>
                    <h3>{labels.yearLabel} {yearGroup.year}</h3>
                    <span>{yearGroup.terms.reduce((total, group) => total + group.records.length, 0)} {labels.coursesUnit}</span>
                  </header>
                  <div className={reportStyles.courseTermGroups}>
                    {yearGroup.terms.map((group, groupIndex) => {
                      const defaultExpanded = Boolean(query || status !== "all") || (yearGroup.year === visibleYearGroups[0]?.year && groupIndex === 0);
                      const expansionKey = `${status}:${normalizedQuery}:${group.key}`;
                      const expanded = expandedTerms[expansionKey] ?? defaultExpanded;
                      const listId = `courses-year-${group.year}-term-${group.term}`;
                      return (
                        <section className={reportStyles.courseTermGroup} key={group.key}>
                          <button
                            aria-controls={listId}
                            aria-expanded={expanded}
                            className={reportStyles.courseTermToggle}
                            onClick={() => setExpandedTerms((current) => ({
                              ...current,
                              [expansionKey]: !(current[expansionKey] ?? defaultExpanded),
                            }))}
                            type="button"
                          >
                            <span className={reportStyles.courseTermTitle}>{labels.termLabel} {group.term}</span>
                            <span className={reportStyles.courseTermCount}>{group.records.length} {labels.coursesUnit}</span>
                            <ChevronDown aria-hidden="true" size={17} />
                          </button>
                          <ul
                            className={`${reportStyles.courseAuditList} ${reportStyles.courseTermList}`}
                            hidden={!expanded}
                            id={listId}
                          >
                            {group.records.map((record) => (
                              <CourseProgressRow
                                key={record.code}
                                curriculumCategory={curriculumCategories.get(normalizeCourseCode(record.code))}
                                groupAssignmentOptions={assignableGroups}
                                language={language}
                                onAssignCourse={onAssignCourse}
                                onStatusChange={onStatusChange}
                                programLabel={programLabel}
                                record={record}
                                saving={savingCourseCode === record.code}
                                assigning={assigningCourseCode === record.code}
                                savingAny={savingCourseCode !== null || assigningCourseCode !== null}
                              />
                            ))}
                          </ul>
                        </section>
                      );
                    })}
                  </div>
                </section>
              ))}
              </section>}
              {visibleExemptions.length > 0 && (
                <section aria-label={labels.exemptedCourses} className={reportStyles.exemptedCourseSection}>
                  <header className={reportStyles.courseYearHeading}>
                    <h3>{labels.exemptedCourses}</h3>
                    <span>{visibleExemptions.length} {labels.coursesUnit}</span>
                  </header>
                  <ul className={reportStyles.courseAuditList}>
                    {visibleExemptions.map((record) => (
                      <CourseProgressRow
                        key={record.code}
                        curriculumCategory={curriculumCategories.get(normalizeCourseCode(record.code))}
                        groupAssignmentOptions={assignableGroups}
                        language={language}
                        onAssignCourse={onAssignCourse}
                        onStatusChange={onStatusChange}
                        programLabel={programLabel}
                        record={record}
                        saving={false}
                        assigning={assigningCourseCode === record.code}
                        savingAny={savingCourseCode !== null || assigningCourseCode !== null}
                      />
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <div className={reportStyles.emptyState}>
              <Search aria-hidden="true" size={26} />
              <strong>{records.length ? labels.noResults : labels.noCourses}</strong>
              {records.length ? <button type="button" onClick={() => { setQuery(""); setStatus("all"); }}>{labels.clearFilters}</button>
                : <Link href="/">{labels.openPlanner}</Link>}
            </div>
          )}
        </>
      ) : groups.length > 0 ? (
        <ul className={reportStyles.courseGroupTree}>
          {groups.map((group) => (
            <CourseGroupNode
              key={group.id}
              assigningCourseCode={assigningCourseCode}
              assignableGroups={assignableGroups}
              group={group}
              language={language}
              onAssignCourse={onAssignCourse}
              onStatusChange={onStatusChange}
              savingCourseCode={savingCourseCode}
            />
          ))}
        </ul>
      ) : (
        <p className={reportStyles.courseGroupEmpty}>{labels.noCourses}</p>
      )}
    </section>
  );
}

const EMPTY_EXEMPTIONS: ExemptedCourse[] = [];

export default function GraduationProgress({ catalog, courses, exemptedCourses = EMPTY_EXEMPTIONS, language, mode = "report", onUserUpdated, user }: GraduationProgressProps) {
  const { faculties: CURRICULUM_FACULTIES, programs: CURRICULUM_PROGRAMS } = catalog;
  const storedProfile = normalizeProfile(readAcademicProfile(user), CURRICULUM_PROGRAMS);
  const [draft, setDraft] = useState<AcademicProfile>(storedProfile);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [courseStatuses, setCourseStatuses] = useState<CourseProgressOverrides>(() => readCourseProgress(user));
  const [courseGroupAssignments, setCourseGroupAssignments] = useState<CourseGroupAssignments>(() => readCourseGroupAssignments(user));
  const [savingCourseCode, setSavingCourseCode] = useState<string | null>(null);
  const [assigningCourseCode, setAssigningCourseCode] = useState<string | null>(null);
  const [statusError, setStatusError] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [reportView, setReportView] = useState<"curriculum" | "courses" | "gaps">("curriculum");
  const [courseFilter, setCourseFilter] = useState<"all" | "unmapped">("all");
  const [courseViewRequest, setCourseViewRequest] = useState(0);
  const [catalogQuery, setCatalogQuery] = useState("");
  const profileEditorRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const labels = copy[language];

  useEffect(() => {
    if (mode !== "report" || !isEditingProfile) return;
    const editor = profileEditorRef.current;
    editor?.scrollIntoView?.({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    editor?.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')?.focus({ preventScroll: true });
  }, [mode, isEditingProfile]);

  const storedProgram = useMemo(() => findCurriculumProgram(CURRICULUM_PROGRAMS, storedProfile.majorId), [CURRICULUM_PROGRAMS, storedProfile.majorId]);
  const storedFaculty = CURRICULUM_FACULTIES.find((faculty) => faculty.id === storedProfile.facultyId) ?? null;
  const storedPathway = findCurriculumPathway(storedProgram, storedProfile.pathwayId);
  const storedCourseList = storedPathway?.courseList ?? storedProgram?.courseList ?? null;
  const storedFocus = findCurriculumFocusOption(storedProgram, storedProfile.focusId ?? null, storedProfile.pathwayId);
  const draftProgram = findCurriculumProgram(CURRICULUM_PROGRAMS, draft.majorId);
  const draftFocusOptions = focusOptionsForProgram(draftProgram, draft.pathwayId);
  const draftFocus = findCurriculumFocusOption(draftProgram, draft.focusId ?? null, draft.pathwayId);
  const sourceHref = storedProgram ? curriculumSourceHref(storedPathway?.sourceUrl ?? storedProgram.sourceUrl) : null;
  const availablePrograms = useMemo(() => CURRICULUM_PROGRAMS.filter((program) => program.facultyId === draft.facultyId), [CURRICULUM_PROGRAMS, draft.facultyId]);
  const progress = useMemo(() => storedProgram && mode === "report"
    ? calculateGraduationProgress(
      courses,
      storedProgram,
      null,
      null,
      storedProfile.pathwayId,
      courseStatuses,
      storedProfile.focusId ?? null,
      courseGroupAssignments,
      [],
      exemptedCourses,
    )
    : null, [courses, storedProgram, storedProfile.pathwayId, storedProfile.focusId, courseStatuses, courseGroupAssignments, exemptedCourses, mode]);
  const hasCurriculumGroups = Boolean(storedPathway?.requirementGroups?.length
    || storedProgram?.requirementGroups?.length
    || progress?.courseGroups.some((group) => group.id !== "unmapped-courses"));
  const hasDetailedRequirements = Boolean(storedPathway?.requirements?.length
    || storedProgram?.requirements.length
    || progress?.requirements.some((requirement) => requirement.id !== "degree-total"));
  const coursesNeedingReview = progress?.courseProgress.filter((record) => record.primaryGroupId === null).length ?? 0;
  const assignableGroups = flattenCourseGroupOptions(progress?.courseGroups ?? [], language);

  if (!user) return null;

  async function updateCourseStatus(code: string, status: CourseProgressStatus) {
    if (!user || savingCourseCode || assigningCourseCode) return;
    const previous = courseStatuses;
    const normalizedCode = normalizeCourseCode(code);
    const nextStatuses: CourseProgressOverrides = { ...courseStatuses, [normalizedCode]: status };
    setCourseStatuses(nextStatuses);
    setStatusError("");
    setSavingCourseCode(code);
    try {
      const updatedUser = await saveCourseProgressPreference(user, nextStatuses);
      onUserUpdated(updatedUser);
    } catch (saveError) {
      console.error("Failed to save course progress status:", saveError);
      setCourseStatuses(previous);
      setStatusError(labels.statusSaveError);
    } finally {
      setSavingCourseCode(null);
    }
  }

  async function updateTermCourseStatuses(codes: string[], status: CourseProgressStatus) {
    if (!user || savingCourseCode || assigningCourseCode || !codes.length) return;
    const previous = courseStatuses;
    const nextStatuses: CourseProgressOverrides = { ...courseStatuses };
    codes.forEach((code) => { nextStatuses[normalizeCourseCode(code)] = status; });
    setCourseStatuses(nextStatuses);
    setStatusError("");
    setSavingCourseCode("bulk");
    try {
      const updatedUser = await saveCourseProgressPreference(user, nextStatuses);
      onUserUpdated(updatedUser);
    } catch (saveError) {
      console.error("Failed to save bulk course progress status:", saveError);
      setCourseStatuses(previous);
      setStatusError(labels.statusSaveError);
    } finally {
      setSavingCourseCode(null);
    }
  }

  async function assignCourseToGroup(code: string, groupId: string) {
    if (!user || assigningCourseCode || savingCourseCode) return;
    const previous = courseGroupAssignments;
    const nextAssignments: CourseGroupAssignments = { ...courseGroupAssignments };
    const assignmentKey = courseGroupAssignmentKey(
      storedProfile.majorId ?? "",
      storedProfile.pathwayId,
      storedProfile.focusId ?? null,
      code,
    );
    delete nextAssignments[normalizeCourseCode(code)];
    if (groupId) nextAssignments[assignmentKey] = groupId;
    else delete nextAssignments[assignmentKey];
    setCourseGroupAssignments(nextAssignments);
    setStatusError("");
    setAssigningCourseCode(code);
    try {
      const updatedUser = await saveCourseGroupAssignmentsPreference(user, nextAssignments);
      onUserUpdated(updatedUser);
    } catch (saveError) {
      console.error("Failed to save course group assignment:", saveError);
      setCourseGroupAssignments(previous);
      setStatusError(labels.groupAssignmentSaveError);
    } finally {
      setAssigningCourseCode(null);
    }
  }

  function changeFaculty(facultyId: string) {
    setError("");
    setDraft((current) => ({ ...current, facultyId: facultyId || null, majorId: null, pathwayId: null, focusId: null }));
  }

  async function saveProfile() {
    if (!user || !draft.facultyId || !draft.majorId || isSaving) return;
    setIsSaving(true);
    setError("");
    try {
      const updatedUser = await saveAcademicProfilePreference(user, draft);
      onUserUpdated(updatedUser);
      if (mode === "report") setIsEditingProfile(false);
    } catch (saveError) {
      console.error("Failed to save academic profile:", saveError);
      setError(labels.saveError);
    } finally {
      setIsSaving(false);
    }
  }

  const pathwayRequired = Boolean(storedProgram?.pathways.length);
  const focusRequired = Boolean(focusOptionsForProgram(storedProgram, storedProfile.pathwayId).length);
  const showEditor = mode === "settings" || isEditingProfile;
  const showOptionalProfileFields = mode !== "settings";
  const unchanged = profileSignature(draft) === profileSignature(storedProfile);
  const needsConfiguration = !storedProgram
    || (pathwayRequired && !storedPathway)
    || (focusRequired && !storedFocus);

  function openCourseUpdates(filter: "all" | "unmapped" = "all") {
    setCourseFilter(filter);
    setCourseViewRequest((current) => current + 1);
    setReportView("courses");
    window.requestAnimationFrame(() => {
      workspaceRef.current?.scrollIntoView?.({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
      workspaceRef.current?.querySelector<HTMLButtonElement>('#report-tab-courses')?.focus({ preventScroll: true });
    });
  }

  const editor = showEditor ? (
    <div ref={profileEditorRef} className={`${styles.academicProfileEditor} ${mode === "report" ? reportStyles.editor : ""}`}>
      {(!storedProgram || (showOptionalProfileFields && (pathwayRequired && !storedPathway || focusRequired && !storedFocus))) && (
        <div className={styles.academicProfileIntro}>
          <strong>
            {storedProgram && showOptionalProfileFields
              ? pathwayRequired && !storedPathway
                ? labels.pathwaySetupTitle
                : labels.focusSetupTitle
              : labels.setupTitle}
          </strong>
          <span>
            {storedProgram && showOptionalProfileFields
              ? pathwayRequired && !storedPathway
                ? labels.pathwaySetupHint
                : labels.focusSetupHint
              : labels.setupHint}
          </span>
        </div>
      )}
      <div className={`${styles.academicProfileFields} ${showOptionalProfileFields && (draftProgram?.pathways.length || draftFocusOptions.length) ? styles.academicProfileFieldsWithPathway : ""}`}>
        <label>
          <span>{labels.faculty}</span>
          <CustomSelect
            aria-label={labels.faculty}
            disabled={isSaving}
            onChange={changeFaculty}
            options={[
              { value: "", label: labels.facultyPlaceholder },
              ...CURRICULUM_FACULTIES.map((faculty) => ({
                value: faculty.id,
                label: facultyName(faculty, language),
              })),
            ]}
            popupLayer={mode === "settings" ? "viewport" : "inline"}
            triggerClassName={`${styles.graduationSelectTrigger} ${mode === "report" ? reportStyles.profileSelectTrigger : ""}`}
            popupClassName={mode === "report" ? reportStyles.reportSelectPopup : undefined}
            value={draft.facultyId ?? ""}
          />
        </label>
        <label>
          <span>{labels.major}</span>
          <CustomSelect
            aria-label={labels.major}
            disabled={isSaving || !draft.facultyId}
            onChange={(majorId) => { setError(""); setDraft((current) => ({ ...current, majorId: majorId || null, pathwayId: null, focusId: null })); }}
            options={[
              { value: "", label: labels.majorPlaceholder },
              ...availablePrograms.map((program) => ({
                value: program.id,
                label: programOptionName(program, availablePrograms, language),
              })),
            ]}
            popupLayer={mode === "settings" ? "viewport" : "inline"}
            triggerClassName={`${styles.graduationSelectTrigger} ${mode === "report" ? reportStyles.profileSelectTrigger : ""}`}
            popupClassName={mode === "report" ? reportStyles.reportSelectPopup : undefined}
            value={draft.majorId ?? ""}
          />
        </label>
        {showOptionalProfileFields && draftProgram?.pathways.length ? (
          <label>
            <span>{labels.pathway}</span>
            <CustomSelect
              aria-label={labels.pathway}
              disabled={isSaving}
              onChange={(pathwayId) => { setError(""); setDraft((current) => ({ ...current, pathwayId: pathwayId || null, focusId: null })); }}
              options={[
                { value: "", label: labels.pathwayPlaceholder },
                ...draftProgram.pathways.map((pathway) => ({
                  value: pathway.id,
                  label: `${pathwayName(pathway, language)} · ${pathway.totalCredits}`,
                })),
              ]}
              popupLayer="inline"
              triggerClassName={`${styles.graduationSelectTrigger} ${mode === "report" ? reportStyles.profileSelectTrigger : ""}`}
            popupClassName={mode === "report" ? reportStyles.reportSelectPopup : undefined}
              value={draft.pathwayId ?? ""}
            />
          </label>
        ) : null}
        {showOptionalProfileFields && draftFocusOptions.length ? (
          <label>
            <span>{labels.focus}</span>
            <CustomSelect
              aria-label={labels.focus}
              disabled={isSaving}
              onChange={(focusId) => { setError(""); setDraft((current) => ({ ...current, focusId: focusId || null })); }}
              options={[
                { value: "", label: labels.focusPlaceholder },
                ...draftFocusOptions.map((focus) => ({
                  value: focus.id,
                  label: focusOptionName(focus, language),
                })),
              ]}
              popupLayer="inline"
              triggerClassName={`${styles.graduationSelectTrigger} ${mode === "report" ? reportStyles.profileSelectTrigger : ""}`}
            popupClassName={mode === "report" ? reportStyles.reportSelectPopup : undefined}
              value={draft.focusId ?? ""}
            />
            {draftFocus && focusOptionDescription(draftFocus, language) && (
              <small className={styles.academicProfileChoiceHint}>{focusOptionDescription(draftFocus, language)}</small>
            )}
          </label>
        ) : null}
      </div>
      <p className={styles.academicProfileHint}>{labels.profileHint}</p>
      {error && <div aria-live="assertive" className={styles.graduationError} role="alert"><TriangleAlert aria-hidden="true" size={15} />{error}</div>}
      <div className={styles.academicProfileActions}>
        {mode === "report" && isEditingProfile && (
          <button
            onClick={() => {
              setDraft(storedProfile);
              setError("");
              setIsEditingProfile(false);
            }}
            type="button"
          >
            {labels.cancel}
          </button>
        )}
        <button
          className={styles.academicProfileSave}
          disabled={isSaving || !draft.facultyId || !draft.majorId
            || (showOptionalProfileFields && draftProgram?.pathways.length ? !draft.pathwayId : false)
            || (showOptionalProfileFields && draftFocusOptions.length ? !draft.focusId : false)
            || unchanged}
          onClick={() => void saveProfile()}
          type="button"
        >
          {isSaving ? <LoaderCircle aria-hidden="true" className={styles.spinner} size={15} /> : <Save aria-hidden="true" size={15} />}
          {isSaving ? labels.saving : labels.save}
        </button>
      </div>
    </div>
  ) : null;

  if (mode === "settings") {
    return (
      <section aria-labelledby="academic-profile-settings-title" className={styles.accountAcademicProfile}>
        <div className={styles.accountAcademicProfileHeader}>
          <span><GraduationCap aria-hidden="true" size={18} /></span>
          <div>
            <strong id="academic-profile-settings-title">{labels.settingsTitle}</strong>
            <small>{labels.settingsHint}</small>
          </div>
        </div>
        {editor}
      </section>
    );
  }

  return (
    <section aria-labelledby="graduation-progress-title" className={reportStyles.graduationPanel}>
      {storedProgram && !needsConfiguration && (
        <div className={reportStyles.startHere}>
          <span className={reportStyles.startIcon}><GraduationCap aria-hidden="true" size={22} /></span>
          <div><small>{labels.start}</small><strong>{labels.startTitle}</strong><p>{labels.startHint}</p></div>
          <button onClick={() => openCourseUpdates()} type="button">{labels.updateCourses}<ArrowRight aria-hidden="true" size={17} /></button>
        </div>
      )}
      <div id="report-overview" className={reportStyles.overviewCard}>
      <div className={reportStyles.graduationHeader}>
        <div className={reportStyles.graduationTitle}>
          <div>
            <h2 id="graduation-progress-title">{labels.title}</h2>
          </div>
        </div>
        {storedProgram && (
          <button
            aria-expanded={isEditingProfile}
            className={reportStyles.graduationEditButton}
            onClick={() => {
              setError("");
              if (isEditingProfile) {
                setDraft(storedProfile);
                setIsEditingProfile(false);
              } else {
                setIsEditingProfile(true);
              }
            }}
            type="button"
          >
            <Settings2 aria-hidden="true" size={14} />{labels.edit}
          </button>
        )}
      </div>

      {needsConfiguration && (
        <div className={reportStyles.curriculumCoverageNotice}>
          <TriangleAlert aria-hidden="true" size={18} />
          <div>
            <strong>
              {storedProgram
                ? pathwayRequired && !storedPathway
                  ? labels.pathwaySetupTitle
                  : labels.focusSetupTitle
                : labels.setupTitle}
            </strong>
            <span>
              {storedProgram
                ? pathwayRequired && !storedPathway
                  ? labels.pathwaySetupHint
                  : labels.focusSetupHint
                : labels.configureHint}
            </span>
            <button
              className={reportStyles.curriculumConfigureButton}
              onClick={() => {
                setError("");
                setIsEditingProfile(true);
              }}
              type="button"
            >
              {labels.configure}
            </button>
          </div>
        </div>
      )}

      {!storedProgram && editor}

      {storedProgram && storedFaculty && progress && (
        <>
          <div className={reportStyles.academicProfileSummary}>
            <div>
              <span>{labels.faculty}</span>
              <strong>{facultyName(storedFaculty, language)}</strong>
            </div>
            <div>
              <span>{labels.major}</span>
              <strong>{programName(storedProgram, language)}</strong>
            </div>
            {storedPathway && (
              <div>
                <span>{labels.pathway}</span>
                <strong>{language === "th" ? storedPathway.nameTh : storedPathway.nameEn}</strong>
              </div>
            )}
            {storedFocus && (
              <div>
                <span>{labels.focus}</span>
                <strong>{focusOptionName(storedFocus, language)}</strong>
              </div>
            )}
          </div>

          {editor}

          <GraduationCreditSummary language={language} progress={progress} />
        </>
      )}
      </div>

      {storedProgram && storedFaculty && progress && (
        <>
          <div className={reportStyles.reportWorkspace} ref={workspaceRef}>
            <MotionTabList className={reportStyles.taskTabs} indicatorClassName={reportStyles.taskTabIndicator} role="tablist" aria-label={labels.workspaceLabel} value={reportView}>
              {([
                { value: "curriculum", label: labels.checklistTab, hint: labels.checklistDescription, Icon: BookOpenCheck },
                { value: "courses", label: labels.coursesTab, hint: labels.coursesDescription, Icon: Settings2 },
                { value: "gaps", label: labels.gapsTab, hint: labels.gapsDescription, Icon: ListPlus },
              ] as const).map(({ value, label, hint, Icon }, index, tabs) => (
                <button
                  aria-controls={`report-panel-${value}`}
                  aria-selected={reportView === value}
                  id={`report-tab-${value}`}
                  key={value}
                  onClick={() => setReportView(value)}
                  onKeyDown={(event) => {
                    if (event.altKey || event.ctrlKey || event.metaKey) return;
                    let nextIndex: number;
                    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
                    else if (event.key === "ArrowLeft") nextIndex = (index + tabs.length - 1) % tabs.length;
                    else if (event.key === "Home") nextIndex = 0;
                    else if (event.key === "End") nextIndex = tabs.length - 1;
                    else return;
                    event.preventDefault();
                    setReportView(tabs[nextIndex].value);
                    document.getElementById(`report-tab-${tabs[nextIndex].value}`)?.focus();
                  }}
                  role="tab"
                  tabIndex={reportView === value ? 0 : -1}
                  type="button"
                >
                  <Icon aria-hidden="true" size={20} />
                  <span><strong>{label}</strong><small>{hint}</small></span>
                  {value === "courses" && <b>{progress.courseProgress.length}</b>}
                </button>
              ))}
            </MotionTabList>

            {statusError && <p className={reportStyles.courseStatusError} role="alert">{statusError}</p>}

            <div aria-labelledby="report-tab-curriculum" className={reportStyles.taskPanel} hidden={reportView !== "curriculum"} id="report-panel-curriculum" role="tabpanel" tabIndex={0}>
              {coursesNeedingReview > 0 && !needsConfiguration && (
                <div className={reportStyles.reviewBanner}>
                  <TriangleAlert aria-hidden="true" size={19} />
                  <div><strong>{labels.reviewTitle(coursesNeedingReview)}</strong><p>{labels.reviewHint}</p></div>
                  <button onClick={() => openCourseUpdates("unmapped")} type="button">{labels.reviewAction}<ArrowRight aria-hidden="true" size={16} /></button>
                </div>
              )}
              {!needsConfiguration && <CurriculumChecklist
                groups={progress.courseGroups}
                language={language}
                onFindCourses={() => setReportView("gaps")}
                renderCourse={(record) => <CourseProgressRow
                  key={record.code}
                  groupAssignmentOptions={assignableGroups}
                  language={language}
                  onAssignCourse={(code, groupId) => void assignCourseToGroup(code, groupId)}
                  onStatusChange={(code, status) => void updateCourseStatus(code, status)}
                  record={record}
                  assigning={assigningCourseCode === record.code}
                  saving={savingCourseCode === record.code}
                  savingAny={savingCourseCode !== null || assigningCourseCode !== null}
                />}
                sourceHref={sourceHref}
              />}
            </div>

            <div aria-labelledby="report-tab-gaps" className={reportStyles.taskPanel} hidden={reportView !== "gaps"} id="report-panel-gaps" role="tabpanel" tabIndex={0}>
          <StudyPlanGaps
            configurationRequired={needsConfiguration}
            courseList={storedCourseList}
            language={language}
            onConfigure={() => { setError(""); setIsEditingProfile(true); }}
            progress={progress}
            sourceHref={sourceHref}
            sourceNote={language === "th"
              ? storedPathway?.sourceNoteTh ?? storedProgram.sourceNoteTh
              : storedPathway?.sourceNoteEn ?? storedProgram.sourceNoteEn}
          />
              <details className={reportStyles.referenceCatalog}>
                <summary>{labels.browseCatalog}<ChevronDown aria-hidden="true" size={17} /></summary>
                <CurriculumCourseCatalog courseList={storedCourseList} language={language} sourceHref={sourceHref} query={catalogQuery} onQueryChange={setCatalogQuery} onClear={() => setCatalogQuery("")} />
              </details>
            </div>
            <div aria-labelledby="report-tab-courses" className={reportStyles.taskPanel} hidden={reportView !== "courses"} id="report-panel-courses" role="tabpanel" tabIndex={0}>
          <CourseProgressAudit
            key={`${storedProgram.id}:${storedProfile.pathwayId ?? ""}:${storedProfile.focusId ?? ""}:${courseViewRequest}`}
            assignableGroups={assignableGroups}
            assigningCourseCode={assigningCourseCode}
            courseList={storedCourseList}
            groups={progress.courseGroups}
            language={language}
            onAssignCourse={(code, groupId) => void assignCourseToGroup(code, groupId)}
            onBulkStatusChange={(codes, status) => void updateTermCourseStatuses(codes, status)}
            onStatusChange={(code, status) => void updateCourseStatus(code, status)}
            programLabel={[
              facultyName(storedFaculty, language),
              programName(storedProgram, language),
              storedPathway ? pathwayName(storedPathway, language) : "",
              storedFocus ? focusOptionName(storedFocus, language) : "",
            ].filter(Boolean).join(" · ")}
            savingCourseCode={savingCourseCode}
            statusError=""
            records={progress.courseProgress}
            sourceHref={sourceHref}
            initialStatus={courseFilter}
            standalone
          />
            </div>
          </div>

          <details className={reportStyles.reportGuide}>
            <summary>{labels.reportGuide}<ChevronDown aria-hidden="true" size={16} /></summary>
            <ol>{labels.guideSteps.map((step) => <li key={step}>{step}</li>)}</ol>
          </details>

          {storedProgram.dataStatus === "catalog" ? (
            <div className={reportStyles.curriculumCoverageNotice}>
              <TriangleAlert aria-hidden="true" size={18} />
              <div>
                <strong>{labels.unavailable}</strong>
                <span>{labels.catalogOnly}</span>
                {sourceHref && (
                  <a href={sourceHref} rel="noreferrer" target="_blank">
                    {labels.officialPage}<ExternalLink aria-hidden="true" size={12} />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <>
              {progress.requirements.length > 0 && (
                <details className={reportStyles.requirementAudit}>
                  <summary>
                    <span><BookOpenCheck aria-hidden="true" size={18} />{labels.requirements}</span>
                    <b>{progress.completedRequirements.length}/{progress.requirements.length} {labels.requirementSummary}</b>
                    <ChevronDown aria-hidden="true" size={18} className={reportStyles.chevron} />
                  </summary>
                  <ul>
                    {progress.requirements.map((requirement) => (
                      <RequirementRow key={requirement.id} language={language} requirement={requirement} />
                    ))}
                  </ul>
                </details>
              )}
              {!hasDetailedRequirements && (
                <div className={reportStyles.curriculumCoverageNotice}>
                  <TriangleAlert aria-hidden="true" size={18} />
                  <div>
                    <strong>{labels.requirements}</strong>
                    <span>{hasCurriculumGroups ? labels.groupStructureOnly : labels.noRequirements}</span>
                  </div>
                </div>
              )}
              <div className={reportStyles.curriculumSource}>
                <span>
                  {storedProgram.curriculumYear === "current"
                    ? labels.currentCurriculum
                    : `${labels.curriculum} ${storedProgram.curriculumYear}`} · {labels.exactSource}
                </span>
                {sourceHref && (
                  <a href={sourceHref} rel="noreferrer" target="_blank">
                    {labels.source}<ExternalLink aria-hidden="true" size={12} />
                  </a>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
