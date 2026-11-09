import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/appwrite", () => ({
  createAdminJwt: vi.fn(),
  signOut: vi.fn(),
}));

import AdminDashboard from "./AdminDashboard";

describe("admin console features", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes("/api/admin/planner-analytics")) {
          return Promise.resolve(new Response(JSON.stringify({
            generatedAt: "2026-11-09T00:00:00Z", nextRefreshAt: "2026-11-10T00:00:00Z",
            scope: { schedules: 0, accounts: 0, scheduleLimit: 200, accountLimit: 500, schedulesCapped: false, accountsCapped: false, unreadableSchedules: 0 },
            summary: { nonemptyPlans: 0, uniqueCourses: 0, courseSelections: 0, averageCourses: 0, profilesWithFaculty: 0 },
            courses: [], faculties: [], programs: [], campuses: [], studyYears: [], terms: [], languages: [], latestSaves: [],
          }), { status: 200, headers: { "Content-Type": "application/json" } }));
        }
        if (url.includes("/api/admin/maintenance")) {
          const input = JSON.parse(String(init?.body)) as { enabled: boolean; message: string };
          return Promise.resolve(
            new Response(
              JSON.stringify({
                maintenance: {
                  enabled: input.enabled,
                  message: input.message,
                  updatedAt: "2026-09-02T01:00:00.000Z",
                  updatedBy: "admin-id",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        if (url.includes("/api/admin/users/user-456")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                schedule: {
                  userId: "user-456",
                  email: "student456@tu.ac.th",
                  name: "Somchai TU",
                  courses: [
                    {
                      id: "course-1",
                      code: "MA111",
                      nameTh: "แคลคูลัส 1",
                      nameEn: "Calculus 1",
                      section: "000001",
                      credits: "3",
                      studyTime: "MON 09:30-11:00",
                      testTime: "",
                      planYear: 1,
                      planTerm: 1,
                    },
                  ],
                  activePlanYear: 1,
                  activePlanTerm: 1,
                  language: "th",
                  createdAt: "2026-09-01T00:00:00.000Z",
                  updatedAt: "2026-09-02T00:00:00.000Z",
                  hasCloudSchedule: true,
                },
                account: { status: "ready", data: { emailVerification: true } },
                preferences: { majorId: "science-cs" },
                cloudSchedule: { status: "ready", data: {} },
                fetchedAt: "2026-11-01T00:00:00.000Z",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        if (url.includes("/api/admin/schedules") && (url.includes("SA110") || url.includes("course="))) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                schedules: [
                  {
                    userId: "user-sa110",
                    email: "sa110student@tu.ac.th",
                    name: "Sociology Fan",
                    courseCount: 3,
                    activePlanYear: 1,
                    activePlanTerm: 2,
                    language: "th",
                    createdAt: "2026-09-01T00:00:00.000Z",
                    updatedAt: "2026-09-02T00:00:00.000Z",
                    matchedCourses: [
                      {
                        code: "SA110",
                        nameTh: "สังคมวิทยาเบื้องต้น",
                        section: "000001",
                        studyTime: "TUE 09:30-11:00",
                        planYear: 1,
                        planTerm: 2,
                      },
                    ],
                  },
                ],
                total: 1,
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        if (url.includes("/api/admin/schedules")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                schedules: [
                  {
                    userId: "user-456",
                    email: "student456@tu.ac.th",
                    name: "Somchai TU",
                    courseCount: 1,
                    activePlanYear: 1,
                    activePlanTerm: 1,
                    language: "th",
                    createdAt: "2026-09-01T00:00:00.000Z",
                    updatedAt: "2026-09-02T00:00:00.000Z",
                  },
                ],
                total: 1,
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              maintenance: { enabled: false },
              notifications: [],
              shoutouts: [],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }),
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("requires confirmation and turns on the protected service switch", async () => {
    render(<AdminDashboard initialMaintenance={{ enabled: false }} />);

    fireEvent.click(screen.getByRole("button", { name: "Turn on update mode" }));

    expect(window.confirm).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/admin/maintenance",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ enabled: true, message: "" }),
        }),
      ),
    );
    expect(await screen.findByRole("heading", { name: "Update mode is on" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Preview public page" })).toHaveAttribute("href", "/under-update");
  });

  it("saves a maintenance message while the planner stays available", async () => {
    render(<AdminDashboard initialMaintenance={{ enabled: false }} />);

    fireEvent.change(screen.getByRole("textbox", { name: "Message on maintenance page" }), { target: { value: "Back at 18:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save message" }));

    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      "/api/admin/maintenance",
      expect.objectContaining({ body: JSON.stringify({ enabled: false, message: "Back at 18:00" }) }),
    ));
    expect(await screen.findByText("Update message saved.")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Planner is available" })).toBeVisible();
  });

  it("loads recent user schedules and opens a user schedule in read-only mode", async () => {
    render(<AdminDashboard initialMaintenance={{ enabled: false }} />);

    // Click User schedules in nav (scoped to Admin sections nav)
    const nav = screen.getByRole("navigation", { name: "Admin sections" });
    const schedulesNav = within(nav).getByRole("button", { name: /User schedules/i });
    fireEvent.click(schedulesNav);

    // Opening the section loads the latest saved schedules automatically.
    expect(await screen.findByText("Somchai TU")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/api/admin/schedules?recent=true&limit=50"), undefined);

    // Search by User ID
    const searchInputs = screen.getAllByPlaceholderText(/student ID/i);
    fireEvent.change(searchInputs[0], { target: { value: "user-456" } });
    const searchBtns = screen.getAllByRole("button", { name: /^Search$/i });
    await waitFor(() => expect(searchBtns[0]).toBeEnabled());
    fireEvent.click(searchBtns[0]);

    // Verify schedule row is loaded with student name and registered email
    expect(await screen.findByText("Somchai TU")).toBeInTheDocument();
    expect(screen.getByText("student456@tu.ac.th")).toBeInTheDocument();

    const inspectBtn = screen.getByRole("button", { name: /Inspect user/i });
    fireEvent.click(inspectBtn);

    expect(await screen.findByRole("heading", { name: "Account details" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cloud plan" }));
    expect(await screen.findByText(/Read-Only User Schedule Inspector/i)).toBeInTheDocument();
    expect(screen.getAllByText("MA111").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/แคลคูลัส 1/i).length).toBeGreaterThan(0);

    // Click back
    fireEvent.click(screen.getAllByRole("button", { name: /Back to user list/i })[0]);
    expect(await screen.findByText("Somchai TU")).toBeInTheDocument();
  });

  it("searches by course code like SA110 and displays registered students and matched course details", async () => {
    render(<AdminDashboard initialMaintenance={{ enabled: false }} />);

    const nav = screen.getByRole("navigation", { name: "Admin sections" });
    const schedulesNav = within(nav).getByRole("button", { name: /User schedules/i });
    fireEvent.click(schedulesNav);
    await screen.findByText("Somchai TU");

    // Click Course Code search type pill
    const coursePill = screen.getByRole("button", { name: /Course Code/i });
    fireEvent.click(coursePill);

    // Search for SA110
    const searchInputs = screen.getAllByPlaceholderText(/course code/i);
    fireEvent.change(searchInputs[0], { target: { value: "SA110" } });
    const searchBtns = screen.getAllByRole("button", { name: /^Search$/i });
    await waitFor(() => expect(searchBtns[0]).toBeEnabled());
    fireEvent.click(searchBtns[0]);

    // Verify student who registered SA110 is displayed
    expect(await screen.findByText("Sociology Fan")).toBeInTheDocument();
    expect(screen.getByText("sa110student@tu.ac.th")).toBeInTheDocument();

    // Verify course match badge is displayed with section
    expect(screen.getAllByText("SA110").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Sec 000001")).toBeInTheDocument();

    // Verify summary header shows count and course code
    expect(screen.getByText(/who registered for/i)).toBeInTheDocument();
  });
});
