import type { Course, Exam, Meeting, ScheduleConflict } from "./types";

export const MAX_TERM_CREDITS = 22;

const DAY_INDEX: Record<string, number> = { MON: 0, TUE: 1, WED: 2, THU: 3, FRI: 4, SAT: 5, SUN: 6 };
const DAY_CODES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

function toMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function parseMeetings(course: Course): Meeting[] {
  const pattern = /(MON|TUE|WED|THU|FRI|SAT|SUN)\s+(\d{1,2}:\d{2})-(\d{1,2}:\d{2})[^\S\r\n]*([^\r\n]*)/gi;
  const meetings = Array.from(course.studyTime.matchAll(pattern)).map((match) => ({
    courseId: course.id,
    courseCode: course.code,
    day: DAY_INDEX[match[1].toUpperCase()],
    start: toMinutes(match[2]),
    end: toMinutes(match[3]),
    startLabel: match[2],
    endLabel: match[3],
    room: match[4].trim() || "N/A",
  }));

  return Array.from(new Map(
    meetings.map((meeting) => [
      String(meeting.day) + "-" + meeting.start + "-" + meeting.end + "-" + meeting.room,
      meeting,
    ]),
  ).values());
}

export function parseExams(course: Course): Exam[] {
  const pattern = /(MIDTERM|FINAL)\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+(\d{1,2}:\d{2})-(\d{1,2}:\d{2})\s*([^\n]*?)(?=\s+(?:MIDTERM|FINAL)\b|$)/gi;
  return Array.from(course.testTime.matchAll(pattern)).map((match) => ({
    courseId: course.id,
    courseCode: course.code,
    type: match[1].toUpperCase() as "MIDTERM" | "FINAL",
    date: match[2],
    start: toMinutes(match[3]),
    end: toMinutes(match[4]),
    timeLabel: `${match[3]}–${match[4]}`,
    room: match[5].trim() || "N/A",
  }));
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

export function courseNeedsQuotaCheck(course: Course) {
  return /โควตา|ขออนุญาต|ยื่นคำร้อง|คำร้อง|รับเฉพาะ|สงวนสิทธิ์|quota|permission|consent|approval|request/i.test(course.note);
}

export function findConflicts(courses: Course[]): ScheduleConflict[] {
  const meetings = courses.flatMap(parseMeetings);
  const exams = courses.flatMap(parseExams);
  const conflicts: ScheduleConflict[] = [];

  for (let i = 0; i < meetings.length; i += 1) {
    for (let j = i + 1; j < meetings.length; j += 1) {
      const a = meetings[i];
      const b = meetings[j];
      if (a.courseId !== b.courseId && a.day === b.day && overlaps(a.start, a.end, b.start, b.end)) {
        conflicts.push({ id: `class-${a.courseId}-${b.courseId}-${a.day}`, kind: "class", first: a.courseCode, second: b.courseCode, detail: `${DAY_CODES[a.day]} · ${a.startLabel}–${a.endLabel} / ${b.startLabel}–${b.endLabel}` });
      }
    }
  }

  for (let i = 0; i < exams.length; i += 1) {
    for (let j = i + 1; j < exams.length; j += 1) {
      const a = exams[i];
      const b = exams[j];
      if (a.courseId !== b.courseId && a.date === b.date && overlaps(a.start, a.end, b.start, b.end)) {
        conflicts.push({ id: `exam-${a.courseId}-${b.courseId}-${a.date}`, kind: "exam", first: a.courseCode, second: b.courseCode, detail: `${a.date} · ${a.timeLabel} / ${b.timeLabel}` });
      }
    }
  }
  return conflicts;
}
