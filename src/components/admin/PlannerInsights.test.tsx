import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PlannerAnalytics } from "@/lib/planner-analytics-types";
import PlannerInsights from "./PlannerInsights";

const data: PlannerAnalytics = {
  generatedAt: "2026-11-09T12:00:00Z", nextRefreshAt: "2026-11-10T12:00:00Z",
  scope: { coverage: "all", schedules: 200, accounts: 500, unreadableSchedules: 1 },
  summary: { nonemptyPlans: 180, uniqueCourses: 11, courseSelections: 900, averageCourses: 4.5, profilesWithFaculty: 400 },
  courses: Array.from({ length: 11 }, (_, index) => ({ id: `TU${100 + index}`, label: `TU${100 + index}`, detail: `Course ${index}`, count: 100 - index })),
  faculties: [{ id: "science", label: "Faculty of Science and Technology", count: 250 }, { id: "__missing", label: "Not provided", count: 250 }],
  programs: [], campuses: [], studyYears: [], terms: [], languages: [],
  latestSaves: [{ date: "2026-11-08", count: 10 }, { date: "2026-11-09", count: 20 }],
};

describe("planner insight charts", () => {
  it("labels complete coverage, omissions, denominators and timestamps with readable chart values", () => {
    render(<PlannerInsights data={data} loading={false} error="" onReload={vi.fn()} />);
    expect(screen.getByText(/Complete coverage: all 500 registered accounts and all 200 saved cloud plans/)).toBeVisible();
    expect(screen.getByText(/Accounts without a saved plan are included in profile charts/)).toBeVisible();
    expect(screen.queryByText(/sample|most recently registered|reads up to/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Guest and unsynced plans are excluded/)).toBeVisible();
    expect(screen.getByText(/1 unreadable saved plan is excluded/)).toBeVisible();
    expect(screen.getAllByText(/09\/11\/2026, 19:00:00/)).toHaveLength(1);
    const faculties = screen.getByRole("region", { name: "Students by faculty" });
    expect(within(faculties).getByText("Faculty of Science and Technology")).toBeVisible();
    expect(within(faculties).getAllByText("50%")).toHaveLength(2);
    expect(screen.getByText(/no course catalog reads or database writes/)).toBeVisible();
  });

  it("expands cached rankings and exposes daily counts without making network requests", () => {
    const reload = vi.fn();
    render(<PlannerInsights data={data} loading={false} error="" onReload={reload} />);
    expect(screen.queryByText("TU110")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all 11" }));
    expect(screen.getByText("TU110")).toBeVisible();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("View daily counts"));
    expect(screen.getByRole("table", { name: "Most recent save dates in all cloud plans" })).toBeVisible();
    expect(screen.getByRole("img", { name: "8 Nov: 10 plans; 9 Nov: 20 plans" })).toBeVisible();
  });

  it("provides loading, empty, and retry states without blocking the rest of the dashboard", () => {
    const reload = vi.fn();
    const { rerender } = render(<PlannerInsights data={null} loading error="" onReload={reload} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading planner insights");
    rerender(<PlannerInsights data={null} loading={false} error="Insights unavailable" onReload={reload} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Insights unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry insights" }));
    expect(reload).toHaveBeenCalledOnce();
    rerender(<PlannerInsights data={{ ...data, courses: [] }} loading={false} error="" onReload={reload} />);
    expect(within(screen.getByRole("region", { name: "Most planned courses" })).getByText("No saved data yet.")).toBeVisible();
  });
});
