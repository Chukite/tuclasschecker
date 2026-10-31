import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser, CloudSchedule } from "@/lib/appwrite";
import type { PlannedCourse } from "@/lib/types";

vi.mock("@/components/navbar-icon.png", () => ({ default: { src: "/navbar-icon.png", width: 192, height: 192 } }));

const fixtures = vi.hoisted(() => {
  const course = (code: string, id: string) => ({
    id,
    academicYear: 2569,
    semester: 1,
    code,
    nameTh: code,
    nameEn: code,
    section: "910001",
    credits: "3",
    studyTime: "MON 09:30-12:30 SC101",
    testTime: "",
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 0,
    available: 30,
    note: "",
    planYear: 1,
    planTerm: 1,
  });

  return {
    guestCourse: course("GUEST101", "guest-course"),
    courseA: course("ACC101", "account-a-course"),
    courseB: course("ACC202", "account-b-course"),
    courseC: course("ACC303", "account-c-course"),
    userA: { $id: "account-a", email: "a@example.com" },
    userB: { $id: "account-b", email: "b@example.com" },
  };
});

const appwrite = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  loadCloudSchedule: vi.fn(),
  saveCloudSchedule: vi.fn(),
  readCampusPreference: vi.fn(() => null),
  readTimetableStyle: vi.fn(() => "classic"),
  readLiquidGlassPreference: vi.fn(() => false),
  readRealtimeSyncPreference: vi.fn(() => false),
  createUserJwt: vi.fn(async () => ({ jwt: "test-jwt" })),
  subscribeScheduleRealtime: vi.fn(() => () => {}),
}));

vi.mock("@/lib/appwrite", () => ({
  getCurrentUser: appwrite.getCurrentUser,
  loadCloudSchedule: appwrite.loadCloudSchedule,
  saveCloudSchedule: appwrite.saveCloudSchedule,
  readCampusPreference: appwrite.readCampusPreference,
  readTimetableStyle: appwrite.readTimetableStyle,
  readLiquidGlassPreference: appwrite.readLiquidGlassPreference,
  readRealtimeSyncPreference: appwrite.readRealtimeSyncPreference,
  createUserJwt: appwrite.createUserJwt,
  subscribeScheduleRealtime: appwrite.subscribeScheduleRealtime,
  DEFAULT_TIMETABLE_STYLE: "classic",
}));

vi.mock("@/components/AuthMenu", () => ({
  default: ({
    user,
    onAuthenticated,
    onSignedOut,
  }: {
    user: AuthUser | null;
    onAuthenticated: (user: AuthUser) => Promise<void>;
    onSignedOut: (userId: string) => void;
  }) => (
    <div>
      <span data-testid="auth-user">{user?.$id ?? "guest"}</span>
      <button onClick={() => void onAuthenticated(fixtures.userA as AuthUser)} type="button">login-a</button>
      <button onClick={() => void onAuthenticated(fixtures.userB as AuthUser)} type="button">login-b</button>
      <button onClick={() => onSignedOut(user?.$id ?? "")} type="button">logout</button>
    </div>
  ),
}));

vi.mock("@/components/ScheduleSeedModal", () => ({
  default: ({
    courses,
    initialMode,
    isOpen,
    onImport,
  }: {
    courses: PlannedCourse[];
    initialMode?: "export" | "import";
    isOpen: boolean;
    onImport: (courses: PlannedCourse[]) => void;
  }) => (
    <div>
      <span data-testid="seed-courses">{courses.map((course) => course.code).join(",")}</span>
      <span data-testid="seed-modal-mode">{isOpen ? initialMode : "closed"}</span>
      <button onClick={() => onImport([fixtures.courseA as PlannedCourse])} type="button">import-a</button>
      <button onClick={() => onImport([fixtures.courseB as PlannedCourse])} type="button">import-b</button>
      <button onClick={() => onImport([fixtures.courseC as PlannedCourse])} type="button">import-c</button>
    </div>
  ),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

import Planner from "@/components/Planner";

// Persistence fixtures expose plan edits independently of the sharing overlay.
vi.mock("@/components/Motion", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/Motion")>(),
  DeferredMount: ({ children }: { children: React.ReactNode }) => children,
}));

function storageKey(name: string, userId?: string) {
  return `tu-class-check:${name}:${userId ? `user:${encodeURIComponent(userId)}` : "guest"}`;
}

function seedLocal(userId: string | undefined, courses: PlannedCourse[], updatedAt = 100) {
  localStorage.setItem(storageKey("schedule", userId), JSON.stringify(courses));
  localStorage.setItem(storageKey("language", userId), "en");
  localStorage.setItem(storageKey("plan-year", userId), "1");
  localStorage.setItem(storageKey("plan-term", userId), "1");
  localStorage.setItem(storageKey("local-updated-at", userId), String(updatedAt));
}

function readLocalCourses(userId?: string) {
  return JSON.parse(localStorage.getItem(storageKey("schedule", userId)) ?? "[]") as PlannedCourse[];
}

function cloudSchedule(courses: PlannedCourse[], updatedAt = 1_000): CloudSchedule {
  return {
    courses,
    activePlanYear: 1,
    activePlanTerm: 1,
    language: "en",
    updatedAt,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function renderPlanner(expectedUser = "guest") {
  const expectedAuthChecks = appwrite.getCurrentUser.mock.calls.length + 1;
  const view = render(<Planner />);
  await waitFor(() => expect(screen.getByTestId("auth-user")).toHaveTextContent(expectedUser));
  await waitFor(() => expect(appwrite.getCurrentUser).toHaveBeenCalledTimes(expectedAuthChecks));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  await screen.findByTestId("seed-courses");
  return view;
}

describe("Planner local-first persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("tu-class-check-hide-how-to", "true");
    localStorage.setItem("tu-class-check-acknowledged:guest", "true");
    localStorage.setItem("tu-class-check-acknowledged:account-a", "true");
    localStorage.setItem("tu-class-check-acknowledged:account-b", "true");
    appwrite.getCurrentUser.mockReset().mockResolvedValue(null);
    appwrite.loadCloudSchedule.mockReset().mockResolvedValue(null);
    appwrite.saveCloudSchedule.mockReset().mockResolvedValue({ $updatedAt: "2026-07-15T00:00:00.000Z" });
    appwrite.readCampusPreference.mockReset().mockReturnValue(null);
    appwrite.readTimetableStyle.mockReset().mockReturnValue("classic");
    appwrite.readLiquidGlassPreference.mockReset().mockReturnValue(false);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ courses: [] }),
    }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the how-to guide on first visit and lets users reopen it", async () => {
    localStorage.removeItem("tu-class-check-hide-how-to");
    const view = await renderPlanner();

    const guide = await screen.findByRole("dialog", { name: "เริ่มใช้งานใน 5 ขั้นตอน" });
    expect(guide).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "หาวิชาที่ตรงกับเทอมของคุณ" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เปิดคู่มือฉบับเต็ม" })).toHaveAttribute("href", "/how-to-use?lang=th");
    fireEvent.click(within(guide).getByRole("button", { name: "ถัดไป" }));
    expect(screen.getByRole("heading", { name: "เลือกปี เลือกภาค แล้วเติมแผน" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "ไม่ต้องแสดงหน้านี้อีก" }));
    expect(localStorage.getItem("tu-class-check-hide-how-to")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "ปิดคำแนะนำการใช้งาน" }));
    expect(screen.queryByRole("dialog", { name: "เริ่มใช้งานใน 5 ขั้นตอน" })).not.toBeInTheDocument();

    view.unmount();
    await renderPlanner();
    expect(screen.queryByRole("dialog", { name: "เริ่มใช้งานใน 5 ขั้นตอน" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "วิธีใช้งาน" }));
    expect(screen.getByRole("dialog", { name: "เริ่มใช้งานใน 5 ขั้นตอน" })).toBeInTheDocument();
  });

  it("opens seed import when the current plan is empty", async () => {
    await renderPlanner();

    expect(screen.getByRole("button", { name: /ส่งต่อ Seed|Share Seed/i })).toBeDisabled();
    const importButton = screen.getByRole("button", { name: /นำเข้า Seed|Import Seed/i });
    expect(importButton).toBeEnabled();

    fireEvent.click(importButton);

    expect(screen.getByTestId("seed-modal-mode")).toHaveTextContent("import");
  });

  // The hourly grid is the default, so the period grid only appears for an
  // account that has opted into it.
  it("aligns meetings against the 90-minute TU class-period scale", async () => {
    const timetableCourse = {
      ...fixtures.guestCourse,
      studyTime: "MON 17:00-18:30 SC101\nTUE 18:30-21:30 SC102",
    } as PlannedCourse;
    seedLocal("account-a", [timetableCourse]);
    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.readTimetableStyle.mockReturnValue("period");

    const { container } = await renderPlanner("account-a");
    const labelElements = Array.from(container.querySelectorAll<HTMLElement>('[class*="timeLabel"]'));
    const labels = labelElements.map((label) => label.textContent);
    const seventeenLabel = labelElements.find((label) => label.textContent === "17:00–18:30");
    const firstClassBlock = screen.getAllByText("17:00–18:30").map((el) => el.closest("button")).find((el) => el?.className.includes("classBlock"));
    const secondClassBlock = screen.getByText("18:30–21:30").closest("button");

    expect(labels).toEqual([
      "08:00–09:30", "09:30–11:00", "11:00–12:30", "12:30–14:00", "14:00–15:30",
      "15:30–17:00", "17:00–18:30", "18:30–20:00", "20:00–21:30",
    ]);
    // Each label is centered over its period column, 45 minutes past the period start.
    expect(Number.parseFloat(seventeenLabel?.style.left ?? "")).toBeCloseTo((585 / 810) * 100, 4);
    expect(Number.parseFloat(firstClassBlock?.style.left ?? "")).toBeCloseTo((540 / 810) * 100, 4);
    expect(Number.parseFloat(firstClassBlock?.style.width ?? "")).toBeCloseTo((90 / 810) * 100, 4);
    expect(Number.parseFloat(secondClassBlock?.style.left ?? "")).toBeCloseTo((630 / 810) * 100, 4);
    expect(Number.parseFloat(secondClassBlock?.style.width ?? "")).toBeCloseTo((180 / 810) * 100, 4);
  });

  it("lays the timetable out in hourly columns by default", async () => {
    const timetableCourse = {
      ...fixtures.guestCourse,
      // 21:30-22:30 falls outside the period grid entirely; the hourly grid
      // runs to 23:00, so it has to survive here.
      studyTime: "MON 17:00-18:30 SC101\nTUE 21:30-22:30 SC102",
    } as PlannedCourse;
    seedLocal(undefined, [timetableCourse]);

    const { container } = await renderPlanner();
    const labels = Array.from(container.querySelectorAll<HTMLElement>('[class*="timeLabel"]')).map((label) => label.textContent);
    const firstClassBlock = screen.getByText("17:00–18:30").closest("button");
    const lateClassBlock = screen.getByText("21:30–22:30").closest("button");

    expect(labels).toEqual([
      "07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
      "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00",
    ]);
    expect(container.querySelector('[class*="weekScrollClassic"]')).toBeInTheDocument();
    // Positions run against the full 07:00-23:00 span, 960 minutes wide.
    expect(Number.parseFloat(firstClassBlock?.style.left ?? "")).toBeCloseTo((600 / 960) * 100, 4);
    expect(Number.parseFloat(firstClassBlock?.style.width ?? "")).toBeCloseTo((90 / 960) * 100, 4);
    expect(Number.parseFloat(lateClassBlock?.style.left ?? "")).toBeCloseTo((870 / 960) * 100, 4);
    expect(Number.parseFloat(lateClassBlock?.style.width ?? "")).toBeCloseTo((60 / 960) * 100, 4);
  });

  // Which of these a block actually paints is decided by container queries
  // against its own size, which jsdom does not evaluate. This pins the content
  // and the title; the per-size behaviour is checked against a real browser.
  it("carries the course identity, time, room and section on a class block", async () => {
    const timetableCourse = {
      ...fixtures.guestCourse,
      nameTh: "โครงสร้างข้อมูล",
      nameEn: "Data Structures",
      section: "910042",
      studyTime: "MON 17:00-18:30 SC101",
    } as PlannedCourse;
    seedLocal(undefined, [timetableCourse]);

    await renderPlanner();
    const block = screen.getByText("17:00–18:30").closest("button");

    // seedLocal stores "en", so the block follows the English name.
    expect(block).toHaveTextContent("GUEST101");
    expect(block).toHaveTextContent("Data Structures");
    expect(block).toHaveTextContent("SC101");
    expect(block).toHaveTextContent("Section 910042");
    // A block that drops lines still has to hand over everything on hover.
    expect(block).toHaveAttribute(
      "title",
      "GUEST101 Data Structures · 17:00–18:30 · SC101 · Section 910042",
    );
  });

  const detailedCourse = {
    ...fixtures.guestCourse,
    nameEn: "Data Structures",
    nameTh: "โครงสร้างข้อมูล",
    section: "910042",
    credits: "3",
    studyTime: "MON 17:00-18:30 SC101",
    testTime: "MIDTERM 5/10/2569 09:00-12:00 SC1058",
    campus: "Rangsit Campus",
    levelName: "Undergraduate",
    revisionCode: "6601",
    instructor: "Dr. Somchai",
    program: "Regular",
    statusDescription: "Open",
    courseDetails: "Lists, stacks, queues and graphs.",
    note: "Requires CS111 first",
    // Seat fields exist on every course; the detail must never surface them.
    capacity: 120,
    enrolled: 118,
    available: 2,
  } as PlannedCourse;

  it("opens a course detail from a class block without exposing seats", async () => {
    seedLocal(undefined, [detailedCourse]);
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: /^Course details:/ }));
    const dialog = await screen.findByRole("dialog", { name: "Data Structures" });

    expect(within(dialog).getByText("GUEST101")).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Section 910042");
    expect(dialog).toHaveTextContent("17:00–18:30");
    expect(dialog).toHaveTextContent("SC101");
    expect(dialog).toHaveTextContent("SC1058");
    expect(dialog).toHaveTextContent("Rangsit Campus");
    expect(dialog).toHaveTextContent("Undergraduate");
    expect(dialog).toHaveTextContent("Dr. Somchai");
    expect(dialog).toHaveTextContent("Lists, stacks, queues and graphs.");
    expect(dialog).toHaveTextContent("Requires CS111 first");

    expect(dialog).not.toHaveTextContent("120");
    expect(dialog).not.toHaveTextContent("118");
    expect(within(dialog).queryByText(/seat/i)).not.toBeInTheDocument();
  });

  it("follows the course onto its new section without closing the detail", async () => {
    const otherSection = {
      ...detailedCourse,
      id: "other-section",
      section: "910043",
      studyTime: "TUE 09:30-11:00 BC201",
      instructor: "Dr. Somsri",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ courses: [detailedCourse, otherSection] }),
    }));
    seedLocal(undefined, [detailedCourse]);
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: /^Course details:/ }));
    const dialog = await screen.findByRole("dialog", { name: "Data Structures" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Change section/ }));

    const sectionDialog = await screen.findByRole("dialog", { name: "Choose a section" });
    const option = await within(sectionDialog).findByRole("button", { name: /Section 910043/ });
    fireEvent.click(option);

    // Switching swaps in a row with a different id, so an id-keyed detail would
    // vanish here instead of following the course.
    const updated = await screen.findByRole("dialog", { name: "Data Structures" });
    expect(updated).toHaveTextContent("Section 910043");
    expect(updated).toHaveTextContent("Dr. Somsri");
    expect(readLocalCourses().map((course) => course.section)).toEqual(["910043"]);
  });

  it("saves guest schedule changes in the guest namespace", async () => {
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));

    await waitFor(() => expect(readLocalCourses()).toEqual([fixtures.courseA]));
    expect(localStorage.getItem(storageKey("schedule", fixtures.userA.$id))).toBeNull();
  });

  it("asks for confirmation before deleting a selected course", async () => {
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    await waitFor(() => expect(readLocalCourses()).toEqual([fixtures.courseA]));

    fireEvent.click(screen.getByTitle("นำออก"));
    expect(screen.getByRole("heading", { name: "ยืนยันการลบวิชา" })).toBeInTheDocument();
    expect(readLocalCourses()).toEqual([fixtures.courseA]);

    fireEvent.click(screen.getByRole("button", { name: "ลบวิชา" }));
    await waitFor(() => expect(readLocalCourses()).toEqual([]));
  });

  it("does not replace an existing cloud schedule with a newer empty local cache on login", async () => {
    seedLocal(fixtures.userA.$id, [], 2_000);
    appwrite.loadCloudSchedule.mockResolvedValue(cloudSchedule([fixtures.courseA as PlannedCourse], 1_000));
    await renderPlanner();
    fireEvent.click(screen.getByRole("button", { name: "login-a" }));
    await screen.findByText(/Synced to your account|ซิงก์กับบัญชีแล้ว/);
    expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC101");
    expect(readLocalCourses(fixtures.userA.$id)).toEqual([fixtures.courseA]);
    expect(appwrite.saveCloudSchedule).not.toHaveBeenCalled();
  });

  it("saves authenticated schedule changes locally after cloud loading succeeds", async () => {
    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.loadCloudSchedule.mockResolvedValue(cloudSchedule([]));
    await renderPlanner(fixtures.userA.$id);

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));

    await waitFor(() => expect(readLocalCourses(fixtures.userA.$id)).toEqual([fixtures.courseA]));
    expect(readLocalCourses()).toEqual([]);
  });

  it("saves authenticated schedule changes locally when cloud loading fails", async () => {
    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.loadCloudSchedule.mockRejectedValue(new Error("Appwrite unavailable"));
    const view = await renderPlanner(fixtures.userA.$id);
    await screen.findByText(/Sync failed|ซิงก์ไม่สำเร็จ/);

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "import-a" }));

    expect(readLocalCourses(fixtures.userA.$id)).toEqual([fixtures.courseA]);
    expect(readLocalCourses()).toEqual([]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_500);
    });
    expect(appwrite.saveCloudSchedule).toHaveBeenCalledTimes(1);

    view.unmount();
    vi.useRealTimers();
    await renderPlanner(fixtures.userA.$id);
    await screen.findByText(/Sync failed|ซิงก์ไม่สำเร็จ/);
    expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC101");
  });

  it("keeps persisting later local edits after a cloud save failure", async () => {
    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.loadCloudSchedule.mockResolvedValue(cloudSchedule([]));
    appwrite.saveCloudSchedule.mockRejectedValue(new Error("Cloud write failed"));
    await renderPlanner(fixtures.userA.$id);
    await screen.findByText(/Synced to your account|ซิงก์กับบัญชีแล้ว/);

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    expect(readLocalCourses(fixtures.userA.$id)).toEqual([fixtures.courseA]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_500);
    });
    expect(appwrite.saveCloudSchedule).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Sync failed|ซิงก์ไม่สำเร็จ/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "import-b" }));
    expect(readLocalCourses(fixtures.userA.$id)).toEqual([fixtures.courseA, fixtures.courseB]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_500);
    });
    expect(appwrite.saveCloudSchedule).toHaveBeenCalledTimes(2);
  });

  it("restores the previous guest schedule after signing out", async () => {
    seedLocal(undefined, [fixtures.guestCourse as PlannedCourse]);
    seedLocal(fixtures.userA.$id, [fixtures.courseA as PlannedCourse]);
    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.loadCloudSchedule.mockResolvedValue(cloudSchedule([fixtures.courseA as PlannedCourse]));
    await renderPlanner(fixtures.userA.$id);
    await waitFor(() => expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC101"));

    fireEvent.click(screen.getByRole("button", { name: "logout" }));

    expect(screen.getByTestId("auth-user")).toHaveTextContent("guest");
    expect(screen.getByTestId("seed-courses")).toHaveTextContent("GUEST101");
    expect(readLocalCourses()).toEqual([fixtures.guestCourse]);
  });

  it("keeps each account in its own local namespace", async () => {
    seedLocal(undefined, [fixtures.guestCourse as PlannedCourse]);
    seedLocal(fixtures.userA.$id, [fixtures.courseA as PlannedCourse]);
    seedLocal(fixtures.userB.$id, [fixtures.courseB as PlannedCourse]);
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "login-a" }));
    await waitFor(() => expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC101"));

    fireEvent.click(screen.getByRole("button", { name: "login-b" }));
    await waitFor(() => expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC202"));
    expect(screen.getByTestId("seed-courses")).not.toHaveTextContent("ACC101");
    expect(readLocalCourses()).toEqual([fixtures.guestCourse]);
    expect(readLocalCourses(fixtures.userA.$id)).toEqual([fixtures.courseA]);
    expect(readLocalCourses(fixtures.userB.$id)).toEqual([fixtures.courseB]);
  });

  it("ignores a delayed cloud response from a previously active account", async () => {
    const accountACloud = deferred<CloudSchedule | null>();
    seedLocal(fixtures.userA.$id, [fixtures.courseA as PlannedCourse]);
    seedLocal(fixtures.userB.$id, [fixtures.courseB as PlannedCourse]);
    appwrite.loadCloudSchedule.mockImplementation((userId: string) => (
      userId === fixtures.userA.$id
        ? accountACloud.promise
        : Promise.resolve(cloudSchedule([fixtures.courseB as PlannedCourse]))
    ));
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "login-a" }));
    await waitFor(() => expect(screen.getByTestId("auth-user")).toHaveTextContent(fixtures.userA.$id));
    fireEvent.click(screen.getByRole("button", { name: "login-b" }));
    await waitFor(() => expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC202"));

    await act(async () => {
      accountACloud.resolve(cloudSchedule([fixtures.courseC as PlannedCourse], 2_000));
      await accountACloud.promise;
    });

    expect(screen.getByTestId("auth-user")).toHaveTextContent(fixtures.userB.$id);
    expect(screen.getByTestId("seed-courses")).toHaveTextContent("ACC202");
    expect(screen.getByTestId("seed-courses")).not.toHaveTextContent("ACC303");
    expect(readLocalCourses(fixtures.userB.$id)).toEqual([fixtures.courseB]);
  });

  it("drops a queued cloud write after switching accounts", async () => {
    const firstSave = deferred<{ $updatedAt: string }>();
    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.loadCloudSchedule.mockResolvedValue(cloudSchedule([]));
    appwrite.saveCloudSchedule
      .mockImplementationOnce(() => firstSave.promise)
      .mockResolvedValue({ $updatedAt: "2026-07-15T00:00:00.000Z" });
    await renderPlanner(fixtures.userA.$id);
    await screen.findByText(/Synced to your account|ซิงก์กับบัญชีแล้ว/);

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_500);
    });
    expect(appwrite.saveCloudSchedule).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "import-b" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_500);
    });
    // The second account-A snapshot is queued behind the unresolved first one.
    expect(appwrite.saveCloudSchedule).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "login-b" }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId("auth-user")).toHaveTextContent(fixtures.userB.$id);

    await act(async () => {
      firstSave.resolve({ $updatedAt: "2026-07-15T00:00:00.000Z" });
      await firstSave.promise;
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(appwrite.saveCloudSchedule).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("auth-user")).toHaveTextContent(fixtures.userB.$id);
  });
});
