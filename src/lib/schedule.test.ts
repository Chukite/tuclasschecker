import { describe, expect, it } from "vitest";
import { parseExams } from "./schedule";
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
