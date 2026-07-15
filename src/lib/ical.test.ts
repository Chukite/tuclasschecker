import { describe, expect, it } from "vitest";
import { createICalendar, escapeICalText } from "./ical";
import type { AcademicTermDates, PlannedCourse } from "./types";

const TERM: AcademicTermDates = {
  academicYear: 2569,
  semester: 1,
  teachingStart: "2026-08-03",
  teachingEnd: "2026-12-20",
  timezone: "Asia/Bangkok",
};

const GENERATED_AT = new Date("2026-07-15T06:00:00.000Z");

function plannedCourse(overrides: Partial<PlannedCourse> = {}): PlannedCourse {
  return {
    id: "el105-910001",
    academicYear: 2569,
    semester: 1,
    code: "EL105",
    nameTh: "ภาษาอังกฤษพื้นฐาน",
    nameEn: "Foundation English",
    section: "910001",
    credits: "3",
    studyTime: "WED 09:30-12:30 SC101",
    testTime: "",
    campus: "Rangsit Campus",
    instructor: "Dr. Example",
    capacity: 30,
    enrolled: 20,
    available: 10,
    note: "",
    planYear: 1,
    planTerm: 1,
    ...overrides,
  };
}

function unfold(content: string) {
  return content.replace(/\r\n[ \t]/g, "");
}

function propertyValues(content: string, property: string) {
  return unfold(content)
    .split("\r\n")
    .filter((line) => line.startsWith(`${property}:`))
    .map((line) => line.slice(property.length + 1));
}

describe("createICalendar", () => {
  it("creates a weekly Asia/Bangkok event for a normal weekday meeting", () => {
    const result = createICalendar([plannedCourse()], TERM, { generatedAt: GENERATED_AT });
    const calendar = unfold(result.content);

    expect(result.eventCount).toBe(1);
    expect(calendar).toContain("BEGIN:VTIMEZONE\r\nTZID:Asia/Bangkok");
    expect(calendar).toContain("DTSTART;TZID=Asia/Bangkok:20260805T093000");
    expect(calendar).toContain("DTEND;TZID=Asia/Bangkok:20260805T123000");
    expect(calendar).toContain("RRULE:FREQ=WEEKLY;BYDAY=WE;UNTIL=20261220T165959Z;WKST=MO");
  });

  it("creates one event per valid meeting for a multi-meeting course", () => {
    const result = createICalendar([
      plannedCourse({ studyTime: "MON 09:00-10:30 SC101\nTHU 13:30-15:00 SC202" }),
    ], TERM, { generatedAt: GENERATED_AT });

    expect(result.eventCount).toBe(2);
    expect(result.content.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(propertyValues(result.content, "UID")).toHaveLength(2);
    expect(new Set(propertyValues(result.content, "UID")).size).toBe(2);
    expect(unfold(result.content)).toContain("BYDAY=MO");
    expect(unfold(result.content)).toContain("BYDAY=TH");
  });

  it("escapes Thai and English text characters", () => {
    const special = plannedCourse({
      nameTh: "ภาษาไทย, ขั้นสูง; บท\\เรียน",
      nameEn: "English, Advanced; Lab\\A",
    });
    const thai = unfold(createICalendar([special], TERM, {
      generatedAt: GENERATED_AT,
      language: "th",
    }).content);
    const english = unfold(createICalendar([special], TERM, {
      generatedAt: GENERATED_AT,
      language: "en",
    }).content);

    expect(thai).toContain("ภาษาไทย\\, ขั้นสูง\\; บท\\\\เรียน");
    expect(english).toContain("English\\, Advanced\\; Lab\\\\A");
    expect(escapeICalText("a,b;c\\d")).toBe("a\\,b\\;c\\\\d");
  });

  it("escapes newlines and punctuation in descriptions", () => {
    const result = createICalendar([plannedCourse({
      campus: "Rangsit, Zone; A",
      instructor: "Dr. One, Two; Lab\\Lead\nAssistant",
    })], TERM, { generatedAt: GENERATED_AT });
    const description = propertyValues(result.content, "DESCRIPTION")[0];

    expect(description).toContain("Campus: Rangsit\\, Zone\\; A\\n");
    expect(description).toContain("Instructor: Dr. One\\, Two\\; Lab\\\\Lead\\nAssistant\\n");
    expect(description).toContain("Verify all course details with REG TU before registration.");
  });

  it("generates stable UIDs independently of DTSTAMP", () => {
    const first = createICalendar([plannedCourse()], TERM, {
      generatedAt: new Date("2026-07-15T00:00:00Z"),
    });
    const second = createICalendar([plannedCourse()], TERM, {
      generatedAt: new Date("2026-07-16T00:00:00Z"),
    });

    expect(propertyValues(first.content, "UID")).toEqual(propertyValues(second.content, "UID"));
    expect(propertyValues(first.content, "DTSTAMP")).not.toEqual(propertyValues(second.content, "DTSTAMP"));
  });

  it("uses the configured teaching-end date as the inclusive Bangkok boundary", () => {
    const result = createICalendar([
      plannedCourse({ studyTime: "SUN 18:00-20:00 SC101" }),
    ], TERM, { generatedAt: GENERATED_AT });
    const calendar = unfold(result.content);

    expect(calendar).toContain("DTSTART;TZID=Asia/Bangkok:20260809T180000");
    expect(calendar).toContain("BYDAY=SU;UNTIL=20261220T165959Z");
  });

  it("skips missing, malformed, reversed, and out-of-range meeting times", () => {
    const result = createICalendar([
      plannedCourse({ id: "missing", studyTime: "TBA" }),
      plannedCourse({ id: "bad-hours", studyTime: "MON 25:00-26:00 SC101" }),
      plannedCourse({ id: "bad-minutes", studyTime: "TUE 10:75-12:00 SC101" }),
      plannedCourse({ id: "reversed", studyTime: "FRI 12:00-11:00 SC101" }),
    ], TERM, { generatedAt: GENERATED_AT });

    expect(result.eventCount).toBe(0);
    expect(result.skippedMeetingCount).toBe(4);
    expect(result.content).not.toContain("BEGIN:VEVENT");
  });

  it("uses CRLF line endings throughout the file", () => {
    const { content } = createICalendar([plannedCourse()], TERM, { generatedAt: GENERATED_AT });

    expect(content.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(content.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(content.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("folds long UTF-8 content lines to at most 75 octets", () => {
    const longName = "การวิเคราะห์ข้อมูลและการสื่อสารภาษาไทยสำหรับนักศึกษามหาวิทยาลัยธรรมศาสตร์";
    const { content } = createICalendar([
      plannedCourse({ nameTh: longName, instructor: `${longName}, ${longName}` }),
    ], TERM, { generatedAt: GENERATED_AT, language: "th" });

    expect(content).toContain("\r\n ");
    for (const line of content.split("\r\n").filter(Boolean)) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(unfold(content)).toContain(longName);
  });

  it("rejects missing or reversed teaching-date configuration", () => {
    expect(() => createICalendar([plannedCourse()], {
      ...TERM,
      teachingStart: "",
    })).toThrow(/YYYY-MM-DD/);
    expect(() => createICalendar([plannedCourse()], {
      ...TERM,
      teachingStart: "2026-12-21",
    })).toThrow(/on or after/);
  });
});
