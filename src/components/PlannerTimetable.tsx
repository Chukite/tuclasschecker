"use client";

import type { CSSProperties, Ref } from "react";
import { memo, useMemo } from "react";
import { MapPin } from "lucide-react";
import { parseMeetings } from "@/lib/schedule";
import { plannerCopy } from "@/lib/planner-copy";
import type { Course, Language } from "@/lib/types";
import type { TimetableStyle } from "@/lib/appwrite";
import styles from "./Planner.module.css";

const COURSE_COLORS = ["#A61D3F", "#165D73", "#6C4B93", "#B66416", "#297052", "#91545F", "#3F5F9A"];
const START_MINUTES = 7 * 60;
const END_MINUTES = 23 * 60;
const TIMELINE_HOURS = (END_MINUTES - START_MINUTES) / 60;
const TIMETABLE_START_MINUTES = 8 * 60;
const TIMETABLE_END_MINUTES = 21 * 60 + 30;
const TIMETABLE_PERIOD_MINUTES = 90;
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

function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:00`;
}

function formatTimelineTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function timetablePosition(minutes: number) {
  return ((minutes - TIMETABLE_START_MINUTES) / (TIMETABLE_END_MINUTES - TIMETABLE_START_MINUTES)) * 100;
}

function courseName(course: Pick<Course, "nameTh" | "nameEn">, language: Language) {
  return (language === "th" ? course.nameTh : course.nameEn) || course.nameTh || course.nameEn || "";
}


/** One renderer and the same meeting geometry for the planner and help examples. */
function PlannerTimetable<T extends Course>({ courses: activeCourses, language, timetableStyle, conflictingCodes = new Set<string>(), onCourseClick, ref, preview = false, previewDays = [0, 2] }: {
  courses: T[]; language: Language; timetableStyle: TimetableStyle; conflictingCodes?: Set<string>;
  onCourseClick: (course: T) => void; ref?: Ref<HTMLDivElement>;
  /** A labelled excerpt for the guide; the planner always shows the complete week. */
  preview?: boolean;
  previewDays?: number[];
}) {
  const t = plannerCopy[language];
  const isClassicTimetable = timetableStyle === "classic";
  const dayTimeLabel = language === "th" ? "วัน / เวลา" : "Day / time";
  const days = language === "th" ? ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const meetings = useMemo(() => activeCourses.flatMap(parseMeetings), [activeCourses]);
  const classicStart = preview ? 9 * 60 : START_MINUTES;
  const classicEnd = preview ? 17 * 60 : END_MINUTES;
  const position = (minutes: number) => ((minutes - classicStart) / (classicEnd - classicStart)) * 100;
  const hours = preview ? CLASSIC_HOURS.filter((hour) => hour >= 9 && hour < 17) : CLASSIC_HOURS;
  return (              <div className={`${styles.weekScroll} ${isClassicTimetable ? styles.weekScrollClassic : styles.weekScrollPeriod}`} ref={ref} style={preview ? { "--timetable-min-width": isClassicTimetable ? "500px" : "800px", "--timeline-hour-width": "12.5%", "--timetable-day-width": "66px" } as CSSProperties : undefined}>
                <div className={styles.timelineHeader}>
                  {isClassicTimetable
                    ? <span className={styles.timelineCorner}>{dayTimeLabel}</span>
                    : <span className={styles.timelineCorner} aria-label={dayTimeLabel} />}
                  <div className={styles.timeHeader}>
                    {isClassicTimetable
                      ? hours.map((hour) => <span className={styles.timeLabel} key={hour} style={{ left: `${position(hour * 60 + 30)}%` }}>{formatTime(hour * 60)}</span>)
                      : <>
                        {TIMETABLE_LABELS.map((minutes) => <span className={styles.timeLabel} key={minutes} style={{ left: `${timetablePosition(minutes + TIMETABLE_PERIOD_MINUTES / 2)}%` }}>{formatTimelineTime(minutes)}–{formatTimelineTime(minutes + TIMETABLE_PERIOD_MINUTES)}</span>)}
                        {TIMETABLE_BOUNDARIES.slice(1, -1).map((minutes) => <span aria-hidden="true" className={styles.timeGridLine} key={`header-line-${minutes}`} style={{ left: `${timetablePosition(minutes)}%` }} />)}
                      </>}
                  </div>
                </div>
                <div className={styles.timelineBody}>
                  {days.map((day, dayIndex) => {
                    if (preview && !previewDays.includes(dayIndex)) return null;
                    const dayMeetings = meetings.filter((meeting) => meeting.day === dayIndex);
                    return <div className={styles.dayRow} key={day}>
                      <div className={styles.dayLabel}><small>{dayIndex + 1}</small><strong>{day}</strong></div>
                      <div className={styles.dayTrack}>
                        {!isClassicTimetable && TIMETABLE_BOUNDARIES.slice(1, -1).map((minutes) => <span aria-hidden="true" className={styles.timeGridLine} key={`day-${dayIndex}-line-${minutes}`} style={{ left: `${timetablePosition(minutes)}%` }} />)}
                        {dayMeetings.map((meeting) => {
                          const courseIndex = activeCourses.findIndex((course) => course.id === meeting.courseId);
                          const course = activeCourses[courseIndex];
                          // Clip meetings to the selected grid. The guide shows a labelled
                          // excerpt; the planner keeps its full 07:00–23:00 classic range.
                          const visibleStart = isClassicTimetable ? preview ? Math.max(meeting.start, classicStart) : meeting.start : Math.max(meeting.start, TIMETABLE_START_MINUTES);
                          const visibleEnd = isClassicTimetable ? preview ? Math.min(meeting.end, classicEnd) : meeting.end : Math.min(meeting.end, TIMETABLE_END_MINUTES);
                          if (visibleEnd <= visibleStart) return null;
                          const left = isClassicTimetable ? position(visibleStart) : timetablePosition(visibleStart);
                          const blockWidth = (isClassicTimetable ? position(visibleEnd) : timetablePosition(visibleEnd)) - left;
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
                          return <button aria-label={`${t.courseDetailTitle}: ${blockTitle}`} className={`${styles.classBlock} ${conflictingCodes.has(meeting.courseCode) ? styles.blockConflict : ""}`} key={`${meeting.courseId}-${meeting.day}-${meeting.start}-${meeting.end}-${meeting.room}`} onClick={() => onCourseClick(course)} title={blockTitle} type="button" style={{ "--course-color": COURSE_COLORS[courseIndex % COURSE_COLORS.length], left: `${Math.max(0, left)}%`, width: `${Math.max(3, blockWidth)}%`, top: `calc(${slot * laneHeight}% + 3px)`, height: `calc(${laneHeight}% - 6px)` } as CSSProperties}>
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
              </div>);
}

export default memo(PlannerTimetable) as typeof PlannerTimetable;
