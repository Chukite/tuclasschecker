import { parseMeetings } from "./schedule";
import type { AcademicTermDates, Language, PlannedCourse } from "./types";

const DAY_CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
const BANGKOK_UTC_OFFSET_HOURS = 7;
const TEXT_ENCODER = new TextEncoder();

export type ICalendarResult = {
  content: string;
  eventCount: number;
  skippedMeetingCount: number;
};

type ICalendarOptions = {
  generatedAt?: Date;
  language?: Language;
};

type ParsedDate = {
  date: Date;
  year: number;
  month: number;
  day: number;
};

function parseIsoDate(value: string): ParsedDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null;
  return { date, year, month, day };
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86_400_000);
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function formatCalendarDate(date: Date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
}

function formatLocalDateTime(date: Date, minutes: number) {
  const dayOffset = Math.floor(minutes / 1_440);
  const normalizedMinutes = minutes % 1_440;
  const eventDate = addDays(date, dayOffset);
  return `${formatCalendarDate(eventDate)}T${pad(Math.floor(normalizedMinutes / 60))}${pad(normalizedMinutes % 60)}00`;
}

function formatUtcDateTime(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function parseClock(value: string, allowEndOfDay = false) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours < 0 || hours > 24) return null;
  if (hours === 24) return allowEndOfDay && minutes === 0 ? 1_440 : null;
  return hours * 60 + minutes;
}

function firstWeekdayOnOrAfter(start: Date, meetingDay: number) {
  const startDay = (start.getUTCDay() + 6) % 7;
  return addDays(start, (meetingDay - startDay + 7) % 7);
}

function hashText(value: string, seed: number) {
  let hash = seed >>> 0;
  for (const byte of TEXT_ENCODER.encode(value)) {
    hash ^= byte;
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function createUid(course: PlannedCourse, meetingDay: number, start: number, end: number, meetingIndex: number) {
  const identity = JSON.stringify([
    course.id,
    course.code,
    course.section,
    course.academicYear,
    course.semester,
    course.planYear,
    course.planTerm,
    meetingDay,
    start,
    end,
    meetingIndex,
  ]);
  return `tucc-${hashText(identity, 2_166_136_261)}-${hashText(identity, 2_654_435_761)}@tu-class-check`;
}

export function escapeICalText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function foldICalLine(line: string) {
  const chunks: string[] = [];
  let current = "";
  let byteLimit = 75;

  for (const character of line) {
    if (current && TEXT_ENCODER.encode(current + character).length > byteLimit) {
      chunks.push(current);
      current = character;
      byteLimit = 74;
    } else {
      current += character;
    }
  }
  chunks.push(current);
  return chunks.join("\r\n ");
}

function validateTermDates(term: AcademicTermDates) {
  if (term.timezone !== "Asia/Bangkok") {
    throw new Error("Only the Asia/Bangkok timezone is supported.");
  }
  if (!Number.isInteger(term.academicYear) || ![1, 2, 3].includes(term.semester)) {
    throw new Error("Academic year and semester are invalid.");
  }
  const start = parseIsoDate(term.teachingStart);
  const end = parseIsoDate(term.teachingEnd);
  if (!start || !end) throw new Error("Teaching dates must use YYYY-MM-DD format.");
  if (start.date.getTime() > end.date.getTime()) {
    throw new Error("Teaching end date must be on or after the start date.");
  }
  return { start, end };
}

function bangkokEndOfDayUtc(end: ParsedDate) {
  return new Date(Date.UTC(
    end.year,
    end.month - 1,
    end.day,
    23 - BANGKOK_UTC_OFFSET_HOURS,
    59,
    59,
  ));
}

export function createICalendar(
  courses: PlannedCourse[],
  term: AcademicTermDates,
  options: ICalendarOptions = {},
): ICalendarResult {
  const { start, end } = validateTermDates(term);
  const generatedAt = options.generatedAt ?? new Date();
  if (Number.isNaN(generatedAt.getTime())) throw new Error("Calendar generation time is invalid.");
  const language = options.language ?? "en";
  const labels = language === "th" ? {
    course: "รายวิชา",
    section: "กลุ่ม",
    room: "ห้อง",
    campus: "ศูนย์",
    instructor: "ผู้สอน",
    verify: "โปรดตรวจสอบรายละเอียดรายวิชากับ REG TU อีกครั้งก่อนลงทะเบียน",
  } : {
    course: "Course",
    section: "Section",
    room: "Room",
    campus: "Campus",
    instructor: "Instructor",
    verify: "Verify all course details with REG TU before registration.",
  };
  const until = formatUtcDateTime(bangkokEndOfDayUtc(end));
  const timestamp = formatUtcDateTime(generatedAt);
  const eventLines: string[][] = [];
  let skippedMeetingCount = 0;

  for (const course of courses) {
    const meetings = parseMeetings(course);
    if (meetings.length === 0) skippedMeetingCount += 1;

    meetings.forEach((meeting, meetingIndex) => {
      const startMinutes = parseClock(meeting.startLabel);
      const endMinutes = parseClock(meeting.endLabel, true);
      if (
        !Number.isInteger(meeting.day)
        || meeting.day < 0
        || meeting.day >= DAY_CODES.length
        || startMinutes === null
        || endMinutes === null
        || endMinutes <= startMinutes
      ) {
        skippedMeetingCount += 1;
        return;
      }

      const firstDate = firstWeekdayOnOrAfter(start.date, meeting.day);
      if (firstDate.getTime() > end.date.getTime()) {
        skippedMeetingCount += 1;
        return;
      }

      const courseName = (
        language === "th"
          ? course.nameTh || course.nameEn
          : course.nameEn || course.nameTh
      ).trim() || course.code;
      const summary = `${course.code} - ${courseName} (${labels.section} ${course.section})`;
      const description = [
        `${labels.course}: ${course.code} - ${courseName}`,
        `${labels.section}: ${course.section}`,
        `${labels.room}: ${meeting.room}`,
        `${labels.campus}: ${course.campus || "N/A"}`,
        ...(course.instructor.trim() ? [`${labels.instructor}: ${course.instructor.trim()}`] : []),
        labels.verify,
      ].join("\n");
      const location = [meeting.room, course.campus].filter(Boolean).join(", ");

      eventLines.push([
        "BEGIN:VEVENT",
        `UID:${createUid(course, meeting.day, startMinutes, endMinutes, meetingIndex)}`,
        `DTSTAMP:${timestamp}`,
        `DTSTART;TZID=Asia/Bangkok:${formatLocalDateTime(firstDate, startMinutes)}`,
        `DTEND;TZID=Asia/Bangkok:${formatLocalDateTime(firstDate, endMinutes)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${DAY_CODES[meeting.day]};UNTIL=${until};WKST=MO`,
        `SUMMARY:${escapeICalText(summary)}`,
        `DESCRIPTION:${escapeICalText(description)}`,
        `LOCATION:${escapeICalText(location)}`,
        "STATUS:CONFIRMED",
        "TRANSP:OPAQUE",
        "END:VEVENT",
      ]);
    });
  }

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TU Class Check//Schedule Export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeICalText(`TU Schedule ${term.academicYear}/${term.semester}`)}`,
    "X-WR-TIMEZONE:Asia/Bangkok",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Bangkok",
    "X-LIC-LOCATION:Asia/Bangkok",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0700",
    "TZOFFSETTO:+0700",
    "TZNAME:ICT",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...eventLines.flat(),
    "END:VCALENDAR",
  ];

  return {
    content: `${lines.map(foldICalLine).join("\r\n")}\r\n`,
    eventCount: eventLines.length,
    skippedMeetingCount,
  };
}
