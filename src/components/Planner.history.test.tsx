import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/appwrite";
import type { PlannedCourse } from "@/lib/types";

const fixtures = vi.hoisted(() => {
  const course = (code: string, id: string, planYear = 1, planTerm = 1) => ({
    id,
    academicYear: 2569,
    semester: planTerm,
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
    planYear,
    planTerm,
  });

  return {
    courseA: course("ACC101", "course-a"),
    courseB: course("ACC202", "course-b"),
    // Lives in year 2 / term 2 so an import can move the active plan.
    courseC: course("ACC303", "course-c", 2, 2),
    user: { $id: "account-a", email: "a@example.com" },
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
  }: {
    user: AuthUser | null;
    onAuthenticated: (user: AuthUser) => Promise<void>;
  }) => (
    <div>
      <span data-testid="auth-user">{user?.$id ?? "guest"}</span>
      <button onClick={() => void onAuthenticated(fixtures.user as AuthUser)} type="button">login</button>
    </div>
  ),
}));

vi.mock("@/components/ScheduleSeedModal", () => ({
  default: ({
    courses,
    onImport,
  }: {
    courses: PlannedCourse[];
    onImport: (courses: PlannedCourse[]) => void;
  }) => (
    <div>
      <span data-testid="seed-courses">{courses.map((course) => course.code).join(",")}</span>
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

// These fixtures expose plan-edit controls outside the real sharing dialog.
vi.mock("@/components/Motion", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/Motion")>(),
  DeferredMount: ({ children }: { children: React.ReactNode }) => children,
}));

async function renderPlanner(expectedUser = "guest") {
  const view = render(<Planner />);
  await waitFor(() => expect(screen.getByTestId("auth-user")).toHaveTextContent(expectedUser));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  await screen.findByTestId("seed-courses");
  return view;
}

function undoButton() {
  return screen.getByRole("button", { name: "ย้อนกลับ" });
}

function redoButton() {
  return screen.getByRole("button", { name: "ทำซ้ำ" });
}

function plannedCodes() {
  return screen.getByTestId("seed-courses").textContent;
}

describe("Planner undo and redo", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("tu-class-check-acknowledged:guest", "true");
    localStorage.setItem("tu-class-check-acknowledged:account-a", "true");
    localStorage.setItem("tu-class-check-hide-how-to", "true");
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

  it("starts with nothing to undo or redo", async () => {
    await renderPlanner();

    expect(undoButton()).toBeDisabled();
    expect(redoButton()).toBeDisabled();
  });

  it("walks back through several edits and forward again", async () => {
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    fireEvent.click(screen.getByRole("button", { name: "import-b" }));
    expect(plannedCodes()).toBe("ACC101,ACC202");

    fireEvent.click(undoButton());
    expect(plannedCodes()).toBe("ACC101");
    fireEvent.click(undoButton());
    expect(plannedCodes()).toBe("");
    expect(undoButton()).toBeDisabled();

    fireEvent.click(redoButton());
    expect(plannedCodes()).toBe("ACC101");
    fireEvent.click(redoButton());
    expect(plannedCodes()).toBe("ACC101,ACC202");
    expect(redoButton()).toBeDisabled();
  });

  it("keeps the restored schedule in local storage", async () => {
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    await waitFor(() => expect(localStorage.getItem("tu-class-check:schedule:guest")).toContain("ACC101"));

    fireEvent.click(undoButton());
    await waitFor(() => expect(localStorage.getItem("tu-class-check:schedule:guest")).toBe("[]"));
  });

  it("drops the redo trail once a new edit is made", async () => {
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    fireEvent.click(undoButton());
    expect(redoButton()).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "import-b" }));
    expect(plannedCodes()).toBe("ACC202");
    expect(redoButton()).toBeDisabled();
  });

  it("restores the study year and term an edit was made in", async () => {
    await renderPlanner();

    // Importing a year 2 / term 2 course moves the planner to that plan.
    fireEvent.click(screen.getByRole("button", { name: "import-c" }));
    expect(screen.getByRole("button", { name: "ภาค 2" })).toHaveAttribute("class", expect.stringContaining("activeTermTab"));

    fireEvent.click(undoButton());
    expect(plannedCodes()).toBe("");
    expect(screen.getByRole("button", { name: "ภาค 1" })).toHaveAttribute("class", expect.stringContaining("activeTermTab"));
  });

  it("undoes a term switch on its own", async () => {
    await renderPlanner();
    const termButtons = within(screen.getByRole("group", { name: "ภาคเรียน" }));
    const summerButton = termButtons.getByRole("button", { name: "ฤดูร้อน" });

    fireEvent.click(summerButton);
    expect(summerButton).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(undoButton());
    expect(termButtons.getByRole("button", { name: "ภาค 1" })).toHaveAttribute("class", expect.stringContaining("activeTermTab"));
  });

  it("keeps the semester dropdown and term buttons synchronized for summer", async () => {
    await renderPlanner();

    const semesterSelect = screen.getByRole("combobox", { name: "ภาคเรียน" });
    const termButtons = within(screen.getByRole("group", { name: "ภาคเรียน" }));

    fireEvent.click(screen.getByRole("button", { name: "ภาคเรียน" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "ฤดูร้อน" }));

    expect(semesterSelect).toHaveValue("3");
    expect(termButtons.getByRole("button", { name: "ฤดูร้อน" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(termButtons.getByRole("button", { name: "ภาค 2" }));
    expect(semesterSelect).toHaveValue("2");
    expect(termButtons.getByRole("button", { name: "ภาค 2" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the semester dropdown and term tabs on the same selected term", async () => {
    await renderPlanner();

    const termSelect = screen.getByRole("button", { name: "ภาคเรียน" });
    fireEvent.click(termSelect);
    const termTwoOption = screen.getAllByRole("option", { name: "2" })
      .find((option) => option.tagName === "BUTTON");
    expect(termTwoOption).toBeTruthy();
    fireEvent.click(termTwoOption as HTMLElement);

    expect(termSelect).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "ภาค 2" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "ฤดูร้อน" }));
    expect(termSelect).toHaveTextContent("ฤดูร้อน");
    expect(screen.getByRole("button", { name: "ฤดูร้อน" })).toHaveAttribute("aria-pressed", "true");
  });

  it("does not let undo cross a sign-in into the guest schedule", async () => {
    await renderPlanner();

    fireEvent.click(screen.getByRole("button", { name: "import-a" }));
    expect(undoButton()).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(screen.getByTestId("auth-user")).toHaveTextContent("account-a"));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    expect(plannedCodes()).toBe("");
    expect(undoButton()).toBeDisabled();
    expect(redoButton()).toBeDisabled();
  });
});
