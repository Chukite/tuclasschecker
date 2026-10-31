import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/appwrite";
import { CURRICULUM_PROGRAMS } from "@/lib/curriculum";
import type { ExemptedCourse } from "@/lib/types";

// Vite imports PNGs as URLs; Next's production loader supplies dimensions.
vi.mock("@/components/navbar-icon.png", () => ({
  default: { src: "/test-navbar-icon.png", width: 64, height: 64 },
}));

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  loadCloudSchedule: vi.fn(),
  readAcademicProfile: vi.fn(),
  readCourseGroupAssignments: vi.fn(() => ({})),
  readCourseProgress: vi.fn(() => ({})),
  saveCourseGroupAssignmentsPreference: vi.fn(),
  saveCourseProgressPreference: vi.fn(),
  readLocalSchedule: vi.fn(),
}));

vi.mock("@/lib/appwrite", () => ({
  getCurrentUser: mocks.getCurrentUser,
  loadCloudSchedule: mocks.loadCloudSchedule,
  readCourseProgress: mocks.readCourseProgress,
  readCourseGroupAssignments: mocks.readCourseGroupAssignments,
  saveCourseGroupAssignmentsPreference: mocks.saveCourseGroupAssignmentsPreference,
  saveCourseProgressPreference: mocks.saveCourseProgressPreference,
  readAcademicProfile: mocks.readAcademicProfile,
  saveAcademicProfilePreference: vi.fn(),
}));

vi.mock("@/lib/curriculum-client", async () => {
  const { CURRICULUM_FACULTIES, CURRICULUM_PROGRAMS } = await import("@/lib/curriculum");
  return {
    loadCurriculumCatalog: async () => ({ faculties: CURRICULUM_FACULTIES, programs: CURRICULUM_PROGRAMS }),
    loadCurriculumProgram: async (id: string) => CURRICULUM_PROGRAMS.find((program) => program.id === id) ?? null,
  };
});

vi.mock("@/lib/schedule-storage", () => ({
  parsePlanTerm: (value: unknown) => [1, 2, 3].includes(Number(value)) ? Number(value) : null,
  parsePlanYear: (value: unknown) => [1, 2, 3, 4].includes(Number(value)) ? Number(value) : null,
  readLocalSchedule: mocks.readLocalSchedule,
  restoreCourses: (value: string) => JSON.parse(value),
}));

import StudyReportPage from "./StudyReportPage";

const user = {
  $id: "student-1",
  email: "student@example.test",
  prefs: { campusId: 2 },
} as unknown as AuthUser;

describe("StudyReportPage", () => {
  beforeEach(() => {
    mocks.getCurrentUser.mockReset();
    mocks.loadCloudSchedule.mockReset();
    mocks.readAcademicProfile.mockReset().mockImplementation((candidate: AuthUser | null) => ({
      facultyId: typeof candidate?.prefs?.facultyId === "string" ? candidate.prefs.facultyId : null,
      majorId: typeof candidate?.prefs?.majorId === "string" ? candidate.prefs.majorId : null,
      pathwayId: null,
      currentPlanYear: 1,
      currentPlanTerm: 1,
    }));
    mocks.readLocalSchedule.mockReset().mockReturnValue({
      courses: [],
      activePlanYear: 1,
      activePlanTerm: 1,
      language: "th",
      updatedAt: 0,
    });
  });

  it("does not expose a report to signed-out visitors", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);

    render(<StudyReportPage />);

    expect(await screen.findByText("เข้าสู่ระบบเพื่อดูรายงานการเรียน")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เปิดเมนูบัญชี" })).toHaveAttribute("href", "/?account=1");
    expect(screen.queryByText("ความคืบหน้าการสำเร็จการศึกษา")).not.toBeInTheDocument();
  });

  it("loads the signed-in user's private schedule for the report", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(user);
    mocks.loadCloudSchedule.mockResolvedValueOnce(null);

    render(<StudyReportPage />);

    await waitFor(() => expect(screen.getByText("ความคืบหน้าการสำเร็จการศึกษา")).toBeInTheDocument());
    expect(mocks.readLocalSchedule).toHaveBeenCalledWith("student-1");
    expect(screen.getByText("ตั้งค่าข้อมูลการศึกษา")).toBeInTheDocument();
  });

  it("loads exempted courses from local and newer cloud schedules", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "nursing" && item.nameTh.includes("พยาบาลศาสตรบัณฑิต")
    );
    const configuredUser = {
      ...user,
      prefs: { ...user.prefs, facultyId: "nursing", majorId: program?.id },
    } as AuthUser;
    const exemption = {
      id: "exemption-ns111",
      academicYear: 2569,
      semester: 1,
      code: "NS111",
      nameTh: "NS111",
      nameEn: "NS111",
      section: "",
      credits: "3",
      studyTime: "",
      testTime: "",
      campus: "",
      instructor: "",
      capacity: 0,
      enrolled: 0,
      available: 0,
      note: "",
    } as ExemptedCourse;
    mocks.getCurrentUser.mockResolvedValue(configuredUser);
    mocks.loadCloudSchedule.mockResolvedValue(null);
    mocks.readLocalSchedule.mockReturnValue({
      courses: [],
      exemptedCourses: [exemption],
      activePlanYear: 1,
      activePlanTerm: 1,
      language: "th",
      updatedAt: 0,
    });

    const localReport = render(<StudyReportPage />);

    fireEvent.click(await screen.findByRole("tab", { name: /อัปเดตรายวิชา/ }));
    expect(screen.getByRole("region", { name: "วิชาที่ได้รับการยกเว้น" })).toBeInTheDocument();
    expect(screen.getByText("ได้รับการยกเว้น")).toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();

    localReport.unmount();
    mocks.readLocalSchedule.mockReturnValue({
      courses: [],
      exemptedCourses: [],
      activePlanYear: 1,
      activePlanTerm: 1,
      language: "th",
      updatedAt: 0,
    });
    mocks.loadCloudSchedule.mockResolvedValue({
      courses: [],
      exemptedCourses: [exemption],
      language: "th",
      updatedAt: 1,
    });

    render(<StudyReportPage />);

    fireEvent.click(await screen.findByRole("tab", { name: /อัปเดตรายวิชา/ }));
    expect(screen.getByRole("region", { name: "วิชาที่ได้รับการยกเว้น" })).toBeInTheDocument();
    expect(screen.getByText("ได้รับการยกเว้น")).toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();
  });

  it("clears private report content after a sign-out in another tab", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(user).mockResolvedValueOnce(null);
    mocks.loadCloudSchedule.mockResolvedValueOnce(null);

    render(<StudyReportPage />);

    await waitFor(() => expect(screen.getByText("ความคืบหน้าการสำเร็จการศึกษา")).toBeInTheDocument());
    fireEvent(window, new Event("focus"));

    expect(await screen.findByText("เข้าสู่ระบบเพื่อดูรายงานการเรียน")).toBeInTheDocument();
    expect(screen.queryByText("ความคืบหน้าการสำเร็จการศึกษา")).not.toBeInTheDocument();
  });

  it("shows an authenticated local plan without waiting for cloud sync", async () => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.readLocalSchedule.mockReturnValue({ courses: [], language: "th", updatedAt: 100 });
    mocks.loadCloudSchedule.mockReturnValue(new Promise(() => {}));
    render(<StudyReportPage />);
    expect(await screen.findByText("ความคืบหน้าการสำเร็จการศึกษา")).toBeInTheDocument();
    expect(screen.queryByText("กำลังโหลดรายงาน")).not.toBeInTheDocument();
  });

  it("keeps the loading state on a new device until its cloud plan is known", async () => {
    let finishCloud!: (value: null) => void;
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.loadCloudSchedule.mockReturnValue(new Promise((resolve) => { finishCloud = resolve; }));
    render(<StudyReportPage />);
    await waitFor(() => expect(mocks.loadCloudSchedule).toHaveBeenCalled());
    expect(screen.getByText("กำลังโหลดรายงาน")).toBeInTheDocument();
    expect(screen.queryByText("ความคืบหน้าการสำเร็จการศึกษา")).not.toBeInTheDocument();
    await act(async () => finishCloud(null));
    expect(await screen.findByText("ความคืบหน้าการสำเร็จการศึกษา")).toBeInTheDocument();
  });

  it("does not restore private content if cloud sync finishes after sign-out", async () => {
    let finishCloud!: (value: { courses: never[]; language: "th"; updatedAt: number }) => void;
    mocks.getCurrentUser.mockResolvedValueOnce(user).mockResolvedValueOnce(null);
    mocks.readLocalSchedule.mockReturnValue({ courses: [], language: "th", updatedAt: 100 });
    mocks.loadCloudSchedule.mockReturnValue(new Promise((resolve) => { finishCloud = resolve; }));
    render(<StudyReportPage />);
    await screen.findByText("ความคืบหน้าการสำเร็จการศึกษา");
    fireEvent(window, new Event("focus"));
    await screen.findByText("เข้าสู่ระบบเพื่อดูรายงานการเรียน");
    await act(async () => finishCloud({ courses: [], language: "th", updatedAt: 200 }));
    expect(screen.getByText("เข้าสู่ระบบเพื่อดูรายงานการเรียน")).toBeInTheDocument();
    expect(screen.queryByText("ความคืบหน้าการสำเร็จการศึกษา")).not.toBeInTheDocument();
  });

  it("shares an in-progress session check across repeated focus events", async () => {
    let finish!: (value: AuthUser) => void;
    mocks.getCurrentUser.mockResolvedValueOnce(user).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    mocks.readLocalSchedule.mockReturnValue({ courses: [], language: "th", updatedAt: 100 });
    mocks.loadCloudSchedule.mockResolvedValue(null);
    render(<StudyReportPage />);
    await screen.findByText("ความคืบหน้าการสำเร็จการศึกษา");
    fireEvent(window, new Event("focus"));
    fireEvent(window, new Event("focus"));
    expect(mocks.getCurrentUser).toHaveBeenCalledTimes(2);
    await act(async () => finish(user));
  });
});
