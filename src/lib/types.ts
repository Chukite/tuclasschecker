export type Language = "th" | "en";

/** The student-controlled state used by the study report. */
export type CourseProgressStatus = "completed" | "in-progress" | "planned";

export type AcademicHistoryStatus = "completed" | "transfer" | "unsuccessful";

/** A durable academic record that does not depend on a course staying in the planner. */
export type AcademicHistoryEntry = {
  id: string;
  code?: string;
  name: string;
  credits: number;
  status: AcademicHistoryStatus;
  origin?: "manual" | "planner";
  academicYear?: number;
  studyYear?: number;
  term?: 1 | 2 | 3;
};

export const MAX_STUDY_PLAN_YEARS = 20;

export type Course = {
  id: string;
  academicYear: number;
  semester: number;
  code: string;
  nameTh: string;
  nameEn: string;
  section: string;
  credits: string;
  studyTime: string;
  testTime: string;
  campusId?: number;
  campus: string;
  levelName?: string;
  revisionCode?: string;
  status?: string;
  statusDescription?: string;
  classSet?: string;
  classSetDescription?: string;
  instructor: string;
  program?: string;
  versionYear?: string;
  quotaFlag?: string;
  reserve?: number;
  feeAdjustment?: number;
  courseDetails?: string;
  capacity: number;
  enrolled: number;
  available: number;
  note: string;
};

export type PlannedCourse = Course & {
  planYear: number;
  planTerm: 1 | 2 | 3;
  /** Optional for backward compatibility with existing saved plans. */
  progressStatus?: CourseProgressStatus;
};

export type ExemptedCourse = Course;

export type AcademicTermDates = {
  academicYear: number;
  semester: 1 | 2 | 3;
  teachingStart: string;
  teachingEnd: string;
  timezone: "Asia/Bangkok";
};

export type Meeting = {
  courseId: string;
  courseCode: string;
  day: number;
  start: number;
  end: number;
  startLabel: string;
  endLabel: string;
  room: string;
};

export type Exam = {
  courseId: string;
  courseCode: string;
  type: "MIDTERM" | "FINAL";
  date: string;
  start: number;
  end: number;
  timeLabel: string;
  room: string;
};

export type ScheduleConflict = {
  id: string;
  kind: "class" | "exam";
  first: string;
  second: string;
  detail: string;
};
