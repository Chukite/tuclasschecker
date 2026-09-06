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
      vi.fn().mockImplementation((url: string) => {
        if (url.includes("/api/admin/maintenance")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                maintenance: {
                  enabled: true,
                  updatedAt: "2026-09-02T01:00:00.000Z",
                  updatedBy: "admin-id",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        if (url.includes("/api/admin/schedules/user-456")) {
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
          body: JSON.stringify({ enabled: true }),
        }),
      ),
    );
    expect(await screen.findByRole("heading", { name: "Update mode is on" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Preview public page" })).toHaveAttribute("href", "/under-update");
  });

  it("navigates to user schedules and opens a user schedule in read-only mode via on-demand search", async () => {
    render(<AdminDashboard initialMaintenance={{ enabled: false }} />);

    // Click User schedules in nav (scoped to Admin sections nav)
    const nav = screen.getByRole("navigation", { name: "Admin sections" });
    const schedulesNav = within(nav).getByRole("button", { name: /User schedules/i });
    fireEvent.click(schedulesNav);

    // Verify on-demand portal prompt is shown without auto-querying
    expect(screen.getByText(/On-Demand User Schedule Search/i)).toBeInTheDocument();

    // Search by User ID
    const searchInputs = screen.getAllByPlaceholderText(/Search by student User ID|Enter Appwrite User ID/i);
    fireEvent.change(searchInputs[0], { target: { value: "user-456" } });
    const searchBtn = screen.getByRole("button", { name: /^Search$/i });
    fireEvent.click(searchBtn);

    // Verify schedule row is loaded with student name and registered email
    expect(await screen.findByText("Somchai TU")).toBeInTheDocument();
    expect(screen.getByText("student456@tu.ac.th")).toBeInTheDocument();

    // Click Inspect schedule
    const inspectBtn = screen.getByRole("button", { name: /Inspect schedule/i });
    fireEvent.click(inspectBtn);

    // Verify read-only viewer opened
    expect(await screen.findByText(/Read-Only User Schedule Inspector/i)).toBeInTheDocument();
    expect(screen.getAllByText("MA111").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/แคลคูลัส 1/i).length).toBeGreaterThan(0);

    // Click back
    fireEvent.click(screen.getByRole("button", { name: /Back to user list/i }));
    expect(await screen.findByText("Somchai TU")).toBeInTheDocument();
  });
});
