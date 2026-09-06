import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminScheduleViewer from "./AdminScheduleViewer";
import type { AdminUserScheduleDetail } from "@/lib/admin-schedule-store";

const mockSchedule: AdminUserScheduleDetail = {
  userId: "user-12345",
  email: "student@tu.ac.th",
  name: "TU Student",
  courses: [
    {
      id: "course-1",
      academicYear: 2567,
      semester: 1,
      code: "TU100",
      nameTh: "พลเมืองและการเรียนรู้ชีวิตจริง",
      nameEn: "Civic Education",
      section: "000001",
      credits: "3",
      studyTime: "MON 09:30-11:00 SC101",
      testTime: "MIDTERM 10/10/2026 09:00-12:00",
      campus: "Rangsit",
      instructor: "Instructor A",
      capacity: 50,
      enrolled: 45,
      available: 5,
      note: "ต้องมีสิทธิ์โควตาพิเศษ",
      planYear: 1,
      planTerm: 1,
    },
    {
      id: "course-2",
      academicYear: 2567,
      semester: 2,
      code: "CS102",
      nameTh: "การเขียนโปรแกรม 2",
      nameEn: "Programming 2",
      section: "000002",
      credits: "3",
      studyTime: "TUE 13:30-15:00 SC102",
      testTime: "",
      campus: "Rangsit",
      instructor: "Instructor B",
      capacity: 50,
      enrolled: 40,
      available: 10,
      note: "",
      planYear: 1,
      planTerm: 2,
    },
  ],
  activePlanYear: 1,
  activePlanTerm: 1,
  language: "th",
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-02T00:00:00.000Z",
  hasCloudSchedule: true,
};

describe("AdminScheduleViewer", () => {
  it("renders read-only banner and student information", () => {
    const onBack = vi.fn();
    render(<AdminScheduleViewer onBack={onBack} schedule={mockSchedule} />);

    expect(screen.getByText(/Read-Only User Schedule Inspector/i)).toBeInTheDocument();
    expect(screen.getByText("user-12345")).toBeInTheDocument();
    expect(screen.getByText("TU Student")).toBeInTheDocument();
    expect(screen.getByText(/student@tu.ac.th/)).toBeInTheDocument();
  });

  it("calls onBack when back button is clicked", () => {
    const onBack = vi.fn();
    render(<AdminScheduleViewer onBack={onBack} schedule={mockSchedule} />);

    fireEvent.click(screen.getByRole("button", { name: /Back to user list/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("filters courses when switching terms", () => {
    render(<AdminScheduleViewer onBack={vi.fn()} schedule={mockSchedule} />);

    // In Term 1: TU100 is visible
    expect(screen.getAllByText("TU100").length).toBeGreaterThan(0);
    expect(screen.queryByText("CS102")).not.toBeInTheDocument();

    // Switch to Term 2
    fireEvent.click(screen.getByRole("button", { name: "Term 2" }));

    // In Term 2: CS102 is visible
    expect(screen.getAllByText("CS102").length).toBeGreaterThan(0);
    expect(screen.queryByText("Civic Education")).not.toBeInTheDocument();
  });

  it("displays quota notice when present", () => {
    render(<AdminScheduleViewer onBack={vi.fn()} schedule={mockSchedule} />);

    expect(screen.getByText(/Special permission \/ Quota course note/i)).toBeInTheDocument();
    expect(screen.getAllByText(/TU100/).length).toBeGreaterThan(0);
  });

  it("toggles timetable style between classic and period", () => {
    render(<AdminScheduleViewer onBack={vi.fn()} schedule={mockSchedule} />);

    const periodBtn = screen.getByRole("button", { name: "TU Period Grid" });
    fireEvent.click(periodBtn);
    expect(periodBtn).toHaveClass(/activeStyle/);

    const classicBtn = screen.getByRole("button", { name: "Classic Grid" });
    fireEvent.click(classicBtn);
    expect(classicBtn).toHaveClass(/activeStyle/);
  });
});
