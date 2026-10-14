"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Eye,
  GraduationCap,
  Info,
  MapPin,
  User,
  X,
} from "lucide-react";
import type { AdminUserScheduleDetail } from "@/lib/admin-schedule-store";
import { courseNeedsQuotaCheck, findConflicts, parseExams, parseMeetings } from "@/lib/schedule";
import type { Language, PlannedCourse } from "@/lib/types";
import styles from "./AdminScheduleViewer.module.css";

const COURSE_COLORS = ["#A61D3F", "#165D73", "#6C4B93", "#B66416", "#297052", "#91545F", "#3F5F9A"];
const DAYS_TH = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"];
const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const START_MINUTES = 7 * 60;
const END_MINUTES = 23 * 60;
const TIMELINE_HOURS = (END_MINUTES - START_MINUTES) / 60;
const TIMETABLE_START_MINUTES = 8 * 60;
const TIMETABLE_END_MINUTES = 21 * 60 + 30;
const TIMETABLE_PERIOD_MINUTES = 90;

const TIMETABLE_LABELS = Array.from(
  { length: (TIMETABLE_END_MINUTES - TIMETABLE_START_MINUTES) / TIMETABLE_PERIOD_MINUTES },
  (_, index) => TIMETABLE_START_MINUTES + index * TIMETABLE_PERIOD_MINUTES,
);
const TIMETABLE_BOUNDARIES = [...TIMETABLE_LABELS, TIMETABLE_END_MINUTES];
const CLASSIC_HOURS = Array.from({ length: TIMELINE_HOURS }, (_, index) => index + START_MINUTES / 60);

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

function courseName(course: Pick<PlannedCourse, "nameTh" | "nameEn">, lang: Language) {
  return (lang === "th" ? course.nameTh : course.nameEn) || course.nameTh || course.nameEn || "";
}

type AdminScheduleViewerProps = {
  schedule: AdminUserScheduleDetail;
  onBack: () => void;
  language?: Language;
};

export default function AdminScheduleViewer({
  schedule,
  onBack,
  language = "th",
}: AdminScheduleViewerProps) {
  const [activePlanYear, setActivePlanYear] = useState<number>(schedule.activePlanYear || 1);
  const [activePlanTerm, setActivePlanTerm] = useState<1 | 2 | 3>(schedule.activePlanTerm || 1);
  const [timetableStyle, setTimetableStyle] = useState<"classic" | "period">("classic");
  const [selectedCourseDetail, setSelectedCourseDetail] = useState<PlannedCourse | null>(null);
  const [copied, setCopied] = useState(false);

  const days = language === "th" ? DAYS_TH : DAYS_EN;
  const isClassicTimetable = timetableStyle === "classic";

  const activeCourses = useMemo(() => {
    return schedule.courses.filter(
      (course) => course.planYear === activePlanYear && course.planTerm === activePlanTerm,
    );
  }, [schedule.courses, activePlanYear, activePlanTerm]);

  const termCredits = useMemo(() => {
    return activeCourses.reduce((sum, c) => sum + (parseFloat(c.credits) || 0), 0);
  }, [activeCourses]);

  const yearCredits = useMemo(() => {
    return schedule.courses
      .filter((course) => course.planYear === activePlanYear)
      .reduce((sum, c) => sum + (parseFloat(c.credits) || 0), 0);
  }, [schedule.courses, activePlanYear]);

  const allCredits = useMemo(() => {
    return schedule.courses.reduce((sum, c) => sum + (parseFloat(c.credits) || 0), 0);
  }, [schedule.courses]);
  const studyYears = Array.from(
    { length: Math.max(4, activePlanYear, ...schedule.courses.map((course) => course.planYear)) },
    (_, index) => index + 1,
  );

  const meetings = useMemo(() => activeCourses.flatMap(parseMeetings), [activeCourses]);
  const exams = useMemo(() => activeCourses.flatMap(parseExams), [activeCourses]);
  const conflicts = useMemo(() => findConflicts(activeCourses), [activeCourses]);
  const quotaCourses = useMemo(() => activeCourses.filter(courseNeedsQuotaCheck), [activeCourses]);

  const conflictingCodes = useMemo(() => {
    const set = new Set<string>();
    for (const conflict of conflicts) {
      set.add(conflict.first);
      set.add(conflict.second);
    }
    return set;
  }, [conflicts]);

  function copyUserId() {
    navigator.clipboard.writeText(schedule.userId).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const initialLetter = (schedule.name || schedule.email || schedule.userId)[0]?.toUpperCase() || "U";

  return (
    <div className={styles.viewerShell}>
      {/* Read-Only Banner */}
      <div className={styles.readonlyBanner}>
        <div className={styles.readonlyTag}>
          <Eye size={17} />
          <span>See only · Read-Only User Schedule Inspector</span>
        </div>
        <button className={styles.backBtn} onClick={onBack} type="button">
          <ArrowLeft size={14} />
          <span>Back to user list</span>
        </button>
      </div>

      {/* User Info Card */}
      <section className={styles.userInfoCard}>
        <div className={styles.userMeta}>
          <div className={styles.userAvatar}>{initialLetter}</div>
          <div className={styles.userDetails}>
            <h2>{schedule.name || schedule.email || "Registered Student"}</h2>
            <div className={styles.userIdRow}>
              <span>User ID:</span>
              <code>{schedule.userId}</code>
              <button
                aria-label="Copy user ID"
                className={styles.copyBtn}
                onClick={copyUserId}
                type="button"
              >
                {copied ? <Check size={11} /> : <Copy size={11} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              {schedule.email && <span>· {schedule.email}</span>}
            </div>
          </div>
        </div>

        <div className={styles.userTimestamps}>
          {schedule.updatedAt ? (
            <span>
              <Clock3 size={13} />
              Last updated {new Date(schedule.updatedAt).toLocaleString()}
            </span>
          ) : (
            <span>No cloud updates yet</span>
          )}
          <span>Preferred language: {schedule.language.toUpperCase()}</span>
        </div>
      </section>

      {/* Year & Term Controls Bar */}
      <section className={styles.planControlsBar}>
        <div aria-label="Study year" className={styles.yearTabs}>
          {studyYears.map((year) => (
            <button
              className={`${styles.yearTab} ${activePlanYear === year ? styles.activeTab : ""}`}
              key={year}
              onClick={() => setActivePlanYear(year)}
              type="button"
            >
              <span>Year {year}</span>
            </button>
          ))}
        </div>

        <div aria-label="Study term" className={styles.termTabs}>
          {([1, 2, 3] as const).map((term) => (
            <button
              className={`${styles.termTab} ${activePlanTerm === term ? styles.activeTab : ""}`}
              key={term}
              onClick={() => setActivePlanTerm(term)}
              type="button"
            >
              <span>{term === 3 ? "Summer" : `Term ${term}`}</span>
            </button>
          ))}
        </div>

        <div className={styles.styleToggle}>
          <button
            className={isClassicTimetable ? styles.activeStyle : ""}
            onClick={() => setTimetableStyle("classic")}
            type="button"
          >
            Classic Grid
          </button>
          <button
            className={!isClassicTimetable ? styles.activeStyle : ""}
            onClick={() => setTimetableStyle("period")}
            type="button"
          >
            TU Period Grid
          </button>
        </div>
      </section>

      {/* Metrics Bar */}
      <div className={styles.metricsBar}>
        <div className={styles.metricCard}>
          <small>Term Credits</small>
          <strong>{termCredits}</strong>
          <span>Year {activePlanYear} · Term {activePlanTerm === 3 ? "Summer" : activePlanTerm}</span>
        </div>
        <div className={styles.metricCard}>
          <small>Year Credits</small>
          <strong>{yearCredits}</strong>
          <span>Total in Year {activePlanYear}</span>
        </div>
        <div className={styles.metricCard}>
          <small>Total 4-Year Credits</small>
          <strong>{allCredits}</strong>
          <span>All planned terms</span>
        </div>
        <div className={styles.metricCard}>
          <small>Courses Planned</small>
          <strong>{activeCourses.length}</strong>
          <span>This term</span>
        </div>
      </div>

      {/* Quota Notice */}
      {quotaCourses.length > 0 && (
        <aside className={styles.noticeAlert}>
          <Info size={18} />
          <div className={styles.alertText}>
            <strong>Special permission / Quota course note</strong>
            <p>
              This user has planned courses with enrollment requirements:{" "}
              {quotaCourses.map((c) => `${c.code} (${c.note})`).join(", ")}
            </p>
          </div>
        </aside>
      )}

      {/* Conflict Warning */}
      {conflicts.length > 0 && (
        <aside className={styles.conflictAlert}>
          <AlertTriangle size={18} />
          <div className={styles.alertText}>
            <strong>Schedule conflicts detected ({conflicts.length})</strong>
            {conflicts.map((conflict) => (
              <div className={styles.conflictItem} key={conflict.id}>
                {conflict.kind === "class" ? "Class conflict" : "Exam conflict"}: {conflict.first} × {conflict.second} ({conflict.detail})
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Weekly Timetable Grid */}
      <section className={styles.timetableWrapper}>
        <div className={styles.timetableHeaderBar}>
          <h3>
            Weekly Schedule · Year {activePlanYear}, Term {activePlanTerm === 3 ? "Summer" : activePlanTerm}
          </h3>
          <span>{activeCourses.length} courses</span>
        </div>

        {activeCourses.length === 0 ? (
          <div className={styles.emptyState}>
            <CalendarDays size={32} />
            <p>No courses scheduled for Year {activePlanYear}, Term {activePlanTerm === 3 ? "Summer" : activePlanTerm}.</p>
          </div>
        ) : (
          <div className={`${styles.weekScroll} ${isClassicTimetable ? styles.weekScrollClassic : styles.weekScrollPeriod}`}>
            <div className={styles.timelineHeader}>
              <span className={styles.timelineCorner}>Day / Time</span>
              <div className={styles.timeHeader}>
                {isClassicTimetable ? (
                  CLASSIC_HOURS.map((hour) => (
                    <span
                      className={styles.timeLabel}
                      key={hour}
                      style={{ left: `${classicPosition(hour * 60 + 30)}%` }}
                    >
                      {formatTime(hour * 60)}
                    </span>
                  ))
                ) : (
                  <>
                    {TIMETABLE_LABELS.map((minutes) => (
                      <span
                        className={styles.timeLabel}
                        key={minutes}
                        style={{ left: `${timetablePosition(minutes + TIMETABLE_PERIOD_MINUTES / 2)}%` }}
                      >
                        {formatTimelineTime(minutes)}–{formatTimelineTime(minutes + TIMETABLE_PERIOD_MINUTES)}
                      </span>
                    ))}
                    {TIMETABLE_BOUNDARIES.slice(1, -1).map((minutes) => (
                      <span
                        aria-hidden="true"
                        className={styles.timeGridLine}
                        key={`line-${minutes}`}
                        style={{ left: `${timetablePosition(minutes)}%` }}
                      />
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className={styles.timelineBody}>
              {days.map((day, dayIndex) => {
                const dayMeetings = meetings.filter((meeting) => meeting.day === dayIndex);
                return (
                  <div className={styles.dayRow} key={day}>
                    <div className={styles.dayLabel}>
                      <small>{dayIndex + 1}</small>
                      <strong>{day}</strong>
                    </div>
                    <div className={styles.dayTrack}>
                      {!isClassicTimetable &&
                        TIMETABLE_BOUNDARIES.slice(1, -1).map((minutes) => (
                          <span
                            aria-hidden="true"
                            className={styles.timeGridLine}
                            key={`track-line-${dayIndex}-${minutes}`}
                            style={{ left: `${timetablePosition(minutes)}%` }}
                          />
                        ))}
                      {dayMeetings.map((meeting) => {
                        const courseIndex = activeCourses.findIndex((c) => c.id === meeting.courseId);
                        const course = activeCourses[courseIndex];
                        const visibleStart = isClassicTimetable
                          ? meeting.start
                          : Math.max(meeting.start, TIMETABLE_START_MINUTES);
                        const visibleEnd = isClassicTimetable
                          ? meeting.end
                          : Math.min(meeting.end, TIMETABLE_END_MINUTES);
                        if (visibleEnd <= visibleStart) return null;

                        const left = isClassicTimetable
                          ? classicPosition(visibleStart)
                          : timetablePosition(visibleStart);
                        const blockWidth =
                          (isClassicTimetable ? classicPosition(visibleEnd) : timetablePosition(visibleEnd)) - left;
                        const overlapping = dayMeetings.filter(
                          (other) => meeting.start < other.end && other.start < meeting.end,
                        );
                        const slot = overlapping.findIndex(
                          (other) => other.courseId === meeting.courseId && other.start === meeting.start,
                        );
                        const laneHeight = 100 / overlapping.length;

                        return (
                          <button
                            className={`${styles.classBlock} ${conflictingCodes.has(meeting.courseCode) ? styles.classBlockConflict : ""}`}
                            key={`${meeting.courseId}-${meeting.day}-${meeting.start}-${meeting.end}-${meeting.room}`}
                            onClick={() => setSelectedCourseDetail(course)}
                            style={
                              {
                                "--course-color": COURSE_COLORS[courseIndex % COURSE_COLORS.length],
                                left: `${Math.max(0, left)}%`,
                                width: `${Math.max(3.5, blockWidth)}%`,
                                top: `calc(${slot * laneHeight}% + 3px)`,
                                height: `calc(${laneHeight}% - 6px)`,
                              } as React.CSSProperties
                            }
                            title={`${meeting.courseCode} ${courseName(course, language)} (${meeting.startLabel}–${meeting.endLabel}) - Click for details`}
                            type="button"
                          >
                            <span className={styles.blockCode}>{meeting.courseCode}</span>
                            <span className={styles.blockName}>{courseName(course, language)}</span>
                            <div className={styles.blockFooter}>
                              <span>{meeting.startLabel}–{meeting.endLabel}</span>
                              <span>{meeting.room}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Detailed Courses List */}
      {activeCourses.length > 0 && (
        <section className={styles.coursesListSection}>
          <div className={styles.sectionHeading}>
            <h3>Course Details (Selected Term)</h3>
            <span>{activeCourses.length} courses</span>
          </div>

          <div className={styles.courseCardsGrid}>
            {activeCourses.map((course, index) => (
              <article
                className={styles.courseCard}
                key={`${course.id}-${course.section}`}
                style={{ "--course-color": COURSE_COLORS[index % COURSE_COLORS.length] } as React.CSSProperties}
              >
                <div className={styles.courseAccentBar} />
                <div className={styles.cardTop}>
                  <strong>{course.code}</strong>
                  <span className={styles.sectionBadge}>Sec {course.section}</span>
                </div>

                <h4 className={styles.courseTitle}>
                  {course.nameTh} {course.nameEn && `(${course.nameEn})`}
                </h4>

                <div className={styles.courseDetailsList}>
                  <div>
                    <GraduationCap size={13} />
                    <span>{course.credits} Credits</span>
                  </div>
                  <div>
                    <Clock3 size={13} />
                    <span>{course.studyTime ? course.studyTime.replace(/\n/g, " · ") : "Time TBA"}</span>
                  </div>
                  {(course.campus || course.instructor) && (
                    <div>
                      <MapPin size={13} />
                      <span>{[course.campus, course.instructor].filter(Boolean).join(" · ")}</span>
                    </div>
                  )}
                  {course.levelName && (
                    <div>
                      <BookOpen size={13} />
                      <span>{course.levelName}</span>
                    </div>
                  )}
                </div>

                {course.note && <div className={styles.courseNote}>{course.note}</div>}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Exams Schedule */}
      {exams.length > 0 && (
        <section className={styles.examsSection}>
          <div className={styles.sectionHeading}>
            <h3>Exam Schedule</h3>
            <span>{exams.length} exams</span>
          </div>

          <div className={styles.examsGrid}>
            {exams.map((exam) => (
              <div className={styles.examCard} key={`${exam.courseId}-${exam.type}`}>
                <span
                  className={`${styles.examTypeBadge} ${
                    exam.type === "MIDTERM" ? styles.midtermBadge : styles.finalBadge
                  }`}
                >
                  {exam.type}
                </span>
                <div className={styles.examInfo}>
                  <strong>{exam.courseCode}</strong>
                  <span>{exam.date} · {exam.timeLabel}</span>
                  {exam.room && <small>Room: {exam.room}</small>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Course Detail Modal Popup */}
      {selectedCourseDetail && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setSelectedCourseDetail(null)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <small style={{ color: "var(--tu-red)", fontWeight: 800 }}>COURSE DETAILS (READ-ONLY)</small>
                <h3>{selectedCourseDetail.code} · Section {selectedCourseDetail.section}</h3>
              </div>
              <button
                className={styles.closeModalBtn}
                onClick={() => setSelectedCourseDetail(null)}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: "4px 0 10px", fontSize: "14px", fontWeight: 700 }}>
              {selectedCourseDetail.nameTh}
              {selectedCourseDetail.nameEn && ` / ${selectedCourseDetail.nameEn}`}
            </p>

            <div className={styles.courseDetailsList} style={{ gap: "9px" }}>
              <div>
                <GraduationCap size={14} />
                <span><strong>Credits:</strong> {selectedCourseDetail.credits}</span>
              </div>
              <div>
                <Clock3 size={14} />
                <span><strong>Class Time:</strong> {selectedCourseDetail.studyTime || "TBA"}</span>
              </div>
              {selectedCourseDetail.testTime && (
                <div>
                  <Calendar size={14} />
                  <span><strong>Exam:</strong> {selectedCourseDetail.testTime}</span>
                </div>
              )}
              {selectedCourseDetail.campus && (
                <div>
                  <MapPin size={14} />
                  <span><strong>Campus:</strong> {selectedCourseDetail.campus}</span>
                </div>
              )}
              {selectedCourseDetail.instructor && (
                <div>
                  <User size={14} />
                  <span><strong>Instructor:</strong> {selectedCourseDetail.instructor}</span>
                </div>
              )}
              {selectedCourseDetail.levelName && (
                <div>
                  <BookOpen size={14} />
                  <span><strong>Level:</strong> {selectedCourseDetail.levelName}</span>
                </div>
              )}
              {selectedCourseDetail.note && (
                <div style={{ marginTop: "6px" }}>
                  <span className={styles.courseNote} style={{ display: "block" }}>
                    <strong>Note:</strong> {selectedCourseDetail.note}
                  </span>
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
              <button
                className={styles.backBtn}
                onClick={() => setSelectedCourseDetail(null)}
                type="button"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
