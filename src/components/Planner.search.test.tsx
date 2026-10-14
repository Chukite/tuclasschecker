import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CampusId } from "@/lib/campus";
import type { Course } from "@/lib/types";

const appwrite = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  loadCloudSchedule: vi.fn(),
  saveCloudSchedule: vi.fn(),
  readCampusPreference: vi.fn<() => CampusId | null>(() => null),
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
  default: () => <span data-testid="auth-ready" />,
}));

vi.mock("@/components/ScheduleSeedModal", () => ({
  default: () => null,
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...props}>{children}</a>
  ),
}));

import Planner from "@/components/Planner";

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function course(code: string, id: string, name: string, academicYear = 2569): Course {
  return {
    id,
    academicYear,
    semester: 1,
    code,
    nameTh: name,
    nameEn: name,
    section: "910001",
    credits: "3",
    studyTime: "MON 09:30-12:30 SC101",
    testTime: "",
    campusId: 2,
    campus: "RANGSIT",
    levelName: "Undergraduate",
    courseDetails: "Expanded course description",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 0,
    available: 30,
    note: "",
  };
}

function withSection(base: Course, section: string): Course {
  return { ...base, id: `${base.id}-${section}`, section };
}

function response(courses: Course[]): Response {
  return {
    ok: true,
    json: async () => ({ courses }),
  } as Response;
}

function requestUrl(input: RequestInfo | URL) {
  return String(input);
}

function queryFrom(input: RequestInfo | URL) {
  return new URL(requestUrl(input), "https://example.test").searchParams;
}

async function renderSearchPlanner() {
  const view = render(<Planner />);
  await waitFor(() => expect(appwrite.getCurrentUser).toHaveBeenCalledTimes(1));
  return view;
}

function startSearch(code: string) {
  const input = screen.getByRole("combobox", { name: "วิชา / ชื่อวิชา / กลุ่ม" });
  fireEvent.change(input, { target: { value: code } });
  const form = input.closest("form");
  if (!form) throw new Error("Search form not found");
  fireEvent.submit(form);
}

async function resolveFetch(request: Deferred<Response>, value: Response) {
  await act(async () => {
    request.resolve(value);
    await request.promise;
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("Planner full-search cancellation", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("tu-class-check-hide-how-to", "true");
    localStorage.setItem("tu-class-check-acknowledged:guest", "true");
    appwrite.getCurrentUser.mockReset().mockResolvedValue(null);
    appwrite.loadCloudSchedule.mockReset().mockResolvedValue(null);
    appwrite.saveCloudSchedule.mockReset().mockResolvedValue({ $updatedAt: "2026-07-15T00:00:00.000Z" });
    appwrite.readCampusPreference.mockReset().mockReturnValue(null);
    appwrite.readTimetableStyle.mockReset().mockReturnValue("classic");
    appwrite.readLiquidGlassPreference.mockReset().mockReturnValue(false);
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows search B when B finishes before search A", async () => {
    const searchA = deferred<Response>();
    const searchB = deferred<Response>();
    fetchMock.mockImplementation((input: RequestInfo | URL) => (
      queryFrom(input).get("q") === "AA" ? searchA.promise : searchB.promise
    ));
    await renderSearchPlanner();

    startSearch("AA");
    const firstSignal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    startSearch("BB");
    expect(firstSignal.aborted).toBe(true);

    await resolveFetch(searchB, response([course("BB", "b", "Newest B result")]));

    expect(screen.getByText("Newest B result")).toBeInTheDocument();
    expect(screen.queryByText("Older A result")).not.toBeInTheDocument();
  });

  it("does not let search A overwrite B when A resolves last", async () => {
    const searchA = deferred<Response>();
    const searchB = deferred<Response>();
    fetchMock.mockImplementation((input: RequestInfo | URL) => (
      queryFrom(input).get("q") === "AA" ? searchA.promise : searchB.promise
    ));
    await renderSearchPlanner();

    startSearch("AA");
    startSearch("BB");
    await resolveFetch(searchB, response([course("BB", "b", "Newest B result")]));
    await resolveFetch(searchA, response([course("AA", "a", "Older A result")]));

    expect(screen.getByText("Newest B result")).toBeInTheDocument();
    expect(screen.queryByText("Older A result")).not.toBeInTheDocument();
  });

  it("does not display an error when an older search is aborted", async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      if (queryFrom(input).get("q") === "BB") {
        return Promise.resolve(response([course("BB", "b", "B result")]));
      }
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted", "AbortError"));
        }, { once: true });
      });
    });
    await renderSearchPlanner();

    startSearch("AA");
    startSearch("BB");

    await screen.findByText("B result");
    expect(screen.queryByText(/operation was aborted|Search cancelled/i)).not.toBeInTheDocument();
  });

  it("cancels an in-progress previous-year fallback when a newer search starts", async () => {
    const fallbackA = deferred<Response>();
    const searchB = deferred<Response>();
    const signals: AbortSignal[] = [];
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const query = queryFrom(input);
      if (query.get("q") === "BB") return searchB.promise;
      if (init?.signal) signals.push(init.signal);
      return query.get("year") === "2569"
        ? Promise.resolve(response([]))
        : fallbackA.promise;
    });
    await renderSearchPlanner();

    startSearch("AA");
    await waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0]).toBe(signals[1]);
    startSearch("BB");
    expect(signals[1].aborted).toBe(true);

    await resolveFetch(searchB, response([course("BB", "b", "Current B result")]));
    await resolveFetch(fallbackA, response([course("AA", "a-old", "Stale fallback A", 2568)]));

    expect(screen.getByText("Current B result")).toBeInTheDocument();
    expect(screen.queryByText("Stale fallback A")).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => {
      const query = queryFrom(input);
      return query.get("q") === "AA" && query.get("year") === "2567";
    })).toBe(false);
  });

  it("keeps the loading state when an old search settles while the latest is pending", async () => {
    const searchA = deferred<Response>();
    const searchB = deferred<Response>();
    fetchMock.mockImplementation((input: RequestInfo | URL) => (
      queryFrom(input).get("q") === "AA" ? searchA.promise : searchB.promise
    ));
    await renderSearchPlanner();

    startSearch("AA");
    startSearch("BB");
    await resolveFetch(searchA, response([course("AA", "a", "Old A result")]));

    expect(screen.getByRole("button", { name: "กำลังค้นหา" })).toBeDisabled();
    expect(screen.queryByText("Old A result")).not.toBeInTheDocument();

    await resolveFetch(searchB, response([course("BB", "b", "Latest B result")]));
    expect(screen.getByText("Latest B result")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ค้นหา" })).not.toBeDisabled();
  });

  it("cancels the active search when the plan term changes", async () => {
    let searchSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((_input: RequestInfo | URL, init?: RequestInit) => {
      searchSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted", "AbortError"));
        }, { once: true });
      });
    });
    await renderSearchPlanner();

    startSearch("AA");
    fireEvent.click(screen.getByRole("button", { name: "ภาค 2" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(searchSignal?.aborted).toBe(true);
    expect(screen.queryByRole("button", { name: "กำลังค้นหา" })).not.toBeInTheDocument();
    expect(screen.queryByText(/operation was aborted|Search cancelled/i)).not.toBeInTheDocument();
  });

  it("aborts on unmount without a state-update warning", async () => {
    const searchA = deferred<Response>();
    let searchSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((_input: RequestInfo | URL, init?: RequestInit) => {
      searchSignal = init?.signal ?? undefined;
      return searchA.promise;
    });
    const view = await renderSearchPlanner();

    startSearch("AA");
    view.unmount();
    expect(searchSignal?.aborted).toBe(true);
    await resolveFetch(searchA, response([course("AA", "a", "Unmounted result")]));

    const consoleOutput = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(consoleOutput).not.toMatch(/unmounted|state update/i);
  });

  it("preserves successful previous-year fallback results", async () => {
    const signals: AbortSignal[] = [];
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.signal) signals.push(init.signal);
      return queryFrom(input).get("year") === "2569"
        ? Promise.resolve(response([]))
        : Promise.resolve(response([course("AA", "a-old", "Previous-year result", 2568)]));
    });
    await renderSearchPlanner();

    startSearch("AA");

    await screen.findByText("Previous-year result");
    expect(screen.getByText("2568", { selector: "strong" })).toBeInTheDocument();
    expect(signals).toHaveLength(2);
    expect(signals[0]).toBe(signals[1]);
  });

  it("offers search-time filtering through 22:00", async () => {
    await renderSearchPlanner();

    const endTimeFilter = screen.getByRole("combobox", { name: "ถึง" });
    expect(within(screen.getByRole("combobox", { name: "ตั้งแต่" })).getByRole("option", { name: "07:00" })).toBeInTheDocument();
    expect(within(endTimeFilter).getByRole("option", { name: "22:00" })).toBeInTheDocument();
    expect(within(endTimeFilter).getByRole("option", { name: "23:00" })).toBeInTheDocument();
  });

  it("synchronizes the draggable time handles with the time controls", async () => {
    await renderSearchPlanner();

    const startSlider = screen.getByRole("slider", { name: "เลื่อนเวลาเริ่มต้น" });
    const endSlider = screen.getByRole("slider", { name: "เลื่อนเวลาสิ้นสุด" });
    expect(startSlider).toHaveAttribute("min", "420");
    expect(startSlider).toHaveAttribute("max", "1380");
    expect(endSlider).toHaveAttribute("min", "420");
    expect(endSlider).toHaveAttribute("max", "1380");

    fireEvent.change(startSlider, { target: { value: "540" } });
    expect(screen.getByRole("combobox", { name: "ตั้งแต่" })).toHaveValue("540");

    fireEvent.change(endSlider, { target: { value: "1320" } });
    expect(screen.getByRole("combobox", { name: "ถึง" })).toHaveValue("1320");
  });

  it("only shows classes fully contained in the selected time window", async () => {
    const overlapsWindow = { ...course("AA", "overlap", "Starts before window"), studyTime: "MON 13:00-16:30 SC101" };
    const startsInWindow = { ...course("AB", "inside", "Starts at window"), studyTime: "MON 16:00-18:00 SC102" };
    fetchMock.mockResolvedValue(response([overlapsWindow, startsInWindow]));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("Starts before window");
    fireEvent.change(screen.getByRole("slider", { name: "เลื่อนเวลาเริ่มต้น" }), { target: { value: "960" } });

    expect(screen.queryByText("Starts before window")).not.toBeInTheDocument();
    expect(screen.getByText("Starts at window")).toBeInTheDocument();
  });

  it("allows more than one class day to be selected", async () => {
    const monday = { ...course("AA", "monday", "Monday course"), studyTime: "MON 09:30-12:30 SC101" };
    const tuesday = { ...course("AB", "tuesday", "Tuesday course"), studyTime: "TUE 09:30-12:30 SC101" };
    fetchMock.mockResolvedValue(response([monday, tuesday]));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("Monday course");
    fireEvent.click(screen.getByRole("button", { name: "จันทร์" }));
    expect(screen.getByText("Monday course")).toBeInTheDocument();
    expect(screen.queryByText("Tuesday course")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "อังคาร" }));
    expect(screen.getByText("Monday course")).toBeInTheDocument();
    expect(screen.getByText("Tuesday course")).toBeInTheDocument();
  });

  it("shows curriculum below the course name and labels the section program", async () => {
    fetchMock.mockResolvedValue(response([{
      ...course("AA", "regular", "Program-labelled course"),
      levelName: "ปริญญาตรี โครงการปกติ",
      revisionCode: "2566",
      versionYear: "2023",
    }]));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("Program-labelled course");
    expect(screen.getByText("หลักสูตร").parentElement).toHaveTextContent("2566 · 2023");
    expect(screen.getByText(/กลุ่ม 910001 · โครงการปกติ/)).toBeInTheDocument();
  });

  it("filters by campus through the API and shows expanded course information", async () => {
    const rangsit = course("AA", "rangsit", "Rangsit course");
    const lampang = { ...course("AA", "lampang", "Lampang course"), campusId: 3, campus: "ศูนย์ลำปาง" };
    fetchMock.mockImplementation((input: RequestInfo | URL) => (
      queryFrom(input).get("campusId") === "3"
        ? Promise.resolve(response([lampang]))
        : Promise.resolve(response([rangsit, lampang]))
    ));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("Rangsit course");
    fireEvent.change(screen.getByRole("combobox", { name: "ศูนย์การศึกษา" }), { target: { value: "3" } });

    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => queryFrom(input).get("campusId") === "3")).toBe(true));
    expect(await screen.findByText("Lampang course")).toBeInTheDocument();
    expect(screen.queryByText("Rangsit course")).not.toBeInTheDocument();
    expect(screen.getAllByText("ศูนย์ลำปาง").length).toBeGreaterThan(1);
    fireEvent.click(screen.getByText("ข้อมูลเพิ่มเติม"));
    expect(screen.getByText("Expanded course description")).toBeInTheDocument();
  });

  async function renderWithSavedCampus() {
    appwrite.getCurrentUser.mockResolvedValue({ $id: "account-a", email: "a@example.test", prefs: { campusId: 3 } });
    appwrite.readCampusPreference.mockReturnValue(3);
    const view = await renderSearchPlanner();
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    return view;
  }

  it("starts searches on the campus saved to the signed-in account", async () => {
    const lampang = { ...course("AA", "lampang", "Lampang course"), campusId: 3, campus: "ศูนย์ลำปาง" };
    fetchMock.mockResolvedValue(response([lampang]));
    await renderWithSavedCampus();

    expect(screen.getByRole("combobox", { name: "ศูนย์การศึกษา" })).toHaveValue("3");

    startSearch("AA");
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => queryFrom(input).get("campusId") === "3")).toBe(true));
    expect(await screen.findByText("Lampang course")).toBeInTheDocument();
  });

  it("still allows searching a campus other than the saved one", async () => {
    const rangsit = course("AA", "rangsit", "Rangsit course");
    fetchMock.mockResolvedValue(response([rangsit]));
    await renderWithSavedCampus();

    fireEvent.change(screen.getByRole("combobox", { name: "ศูนย์การศึกษา" }), { target: { value: "2" } });
    startSearch("AA");

    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => queryFrom(input).get("campusId") === "2")).toBe(true));
    expect(await screen.findByText("Rangsit course")).toBeInTheDocument();
  });

  it("treats the saved campus as the resting state of the filter", async () => {
    fetchMock.mockResolvedValue(response([]));
    await renderWithSavedCampus();

    // Sitting on the saved campus is not an override, so there is nothing to clear.
    expect(screen.getByRole("button", { name: "ล้างตัวกรอง" })).toBeDisabled();

    fireEvent.change(screen.getByRole("combobox", { name: "ศูนย์การศึกษา" }), { target: { value: "2" } });
    expect(screen.getByRole("button", { name: "ล้างตัวกรอง" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "ล้างตัวกรอง" }));
    expect(screen.getByRole("combobox", { name: "ศูนย์การศึกษา" })).toHaveValue("3");
  });

  it("leaves the filter on every campus for guests", async () => {
    fetchMock.mockResolvedValue(response([]));
    await renderSearchPlanner();

    expect(screen.getByRole("combobox", { name: "ศูนย์การศึกษา" })).toHaveValue("all");

    startSearch("AA");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls.every(([input]) => queryFrom(input).get("campusId") === null)).toBe(true);
  });

  it("allows more than seven courses while keeping the 22-credit cap", async () => {
    const courses = Array.from({ length: 9 }, (_, index) => ({
      ...course(`A${index}`, `course-${index}`, `Course ${index}`),
      credits: "2",
    }));
    fetchMock.mockResolvedValue(response(courses));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("Course 0");
    fireEvent.click(screen.getByRole("button", { name: /แสดงเพิ่มเติม/ }));
    screen.getAllByRole("button", { name: "เพิ่มลงตาราง" }).slice(0, 8).forEach((button) => fireEvent.click(button));

    expect(screen.queryByText(/ไม่เกิน 7 รายวิชา/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "เลือกแล้ว" })).toHaveLength(8);
  });

  it("still blocks additions above 22 credits", async () => {
    const courses = Array.from({ length: 8 }, (_, index) => course(`B${index}`, `credit-${index}`, `Credit course ${index}`));
    fetchMock.mockResolvedValue(response(courses));
    await renderSearchPlanner();

    startSearch("BB");
    await screen.findByText("Credit course 0");
    fireEvent.click(screen.getByRole("button", { name: /แสดงเพิ่มเติม/ }));
    screen.getAllByRole("button", { name: "เพิ่มลงตาราง" }).forEach((button) => fireEvent.click(button));

    expect(screen.getByText("คุณลงทะเบียนเรียนได้ไม่เกิน 22 หน่วยกิตต่อภาคเรียน")).toBeInTheDocument();
  });

  it("requires confirmation before changing an already selected course section", async () => {
    const firstSection = course("AA", "a", "First section");
    const secondSection = withSection(course("AA", "a", "Second section"), "910002");
    fetchMock.mockResolvedValue(response([firstSection, secondSection]));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("First section");
    fireEvent.click(screen.getAllByRole("button", { name: "เพิ่มลงตาราง" })[0]);

    const duplicateResultButton = screen.getAllByRole("button", { name: "เปลี่ยนกลุ่ม" })[0];
    expect(duplicateResultButton).toBeInTheDocument();
    fireEvent.click(duplicateResultButton);
    expect(screen.getByRole("heading", { name: "วิชานี้เลือกแล้ว" })).toBeInTheDocument();

    const confirmation = screen.getByRole("dialog");
    expect(within(confirmation).getByText(/910001.*910002/)).toBeInTheDocument();
    fireEvent.click(within(confirmation).getByRole("button", { name: "เปลี่ยนกลุ่ม" }));
    expect(screen.getAllByText(/กลุ่ม 910002/).length).toBeGreaterThan(0);
  });

  it("requires confirmation when adding a selected course to another plan year", async () => {
    const selectedCourse = course("AA", "a", "Selected course");
    fetchMock.mockResolvedValue(response([selectedCourse]));
    await renderSearchPlanner();

    startSearch("AA");
    await screen.findByText("Selected course");
    fireEvent.click(screen.getByRole("button", { name: "เพิ่มลงตาราง" }));
    fireEvent.click(screen.getByRole("button", { name: /ชั้นปี\s*2/ }));
    fireEvent.click(screen.getByRole("button", { name: "เพิ่มลงตาราง" }));

    const confirmation = screen.getByRole("dialog");
    expect(within(confirmation).getByText(/แผนอื่น.*ชั้นปี 1/)).toBeInTheDocument();
    fireEvent.click(within(confirmation).getByRole("button", { name: "เพิ่มในแผนนี้" }));
    expect(screen.getAllByText("Selected course").length).toBeGreaterThan(1);
  });
});
