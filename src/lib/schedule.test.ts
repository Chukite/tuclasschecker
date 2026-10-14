import { describe, expect, it } from "vitest";
import { findConflicts, parseExams, parseMeetings } from "./schedule";
import type { Course } from "./types";

function course(testTime: string): Course {
  return {
    id: "tu122-026901",
    academicYear: 2569,
    semester: 1,
    code: "TU122",
    nameTh: "กฎหมายไทย",
    nameEn: "Thai Law",
    section: "026901",
    credits: "3",
    studyTime: "WED 13:30-16:30 N/A",
    testTime,
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 0,
    available: 30,
    note: "",
  };
}

describe("parseExams", () => {
  it("keeps midterm and final records separate when they share one line", () => {
    const exams = parseExams(course("MIDTERM 23/09/69 13:00-16:00 N/A FINAL 27/11/69 09:00-12:00 N/A"));

    expect(exams).toHaveLength(2);
    expect(exams.map(({ type }) => type)).toEqual(["MIDTERM", "FINAL"]);
    expect(exams.map(({ date, timeLabel, room }) => ({ date, timeLabel, room }))).toEqual([
      { date: "23/09/69", timeLabel: "13:00–16:00", room: "N/A" },
      { date: "27/11/69", timeLabel: "09:00–12:00", room: "N/A" },
    ]);
  });
});

describe("meeting lines without rooms", () => {
  it("keeps the following meeting when the previous line has no room", () => {
    const meetings = parseMeetings({ ...course(""), studyTime: "MON 09:00-10:00\r\nTUE 11:00-12:00 SC101" });
    expect(meetings.map(({ day, room }) => ({ day, room }))).toEqual([{ day: 0, room: "N/A" }, { day: 1, room: "SC101" }]);
  });

  it("detects a clash on the following line even when both rooms are unknown", () => {
    const first = { ...course(""), studyTime: "MON 09:00-10:00\nTUE 11:00-12:00" };
    const second = { ...course(""), id: "second", code: "TU100", studyTime: "TUE 11:30-12:30" };
    expect(findConflicts([first, second])).toEqual([expect.objectContaining({ kind: "class", first: "TU122", second: "TU100" })]);
  });
});
