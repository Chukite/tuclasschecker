import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PlannedCourseProgress, RequirementGroupProgress } from "@/lib/curriculum";
import CurriculumChecklist from "./CurriculumChecklist";

function group(overrides: Partial<RequirementGroupProgress> = {}): RequirementGroupProgress {
  return {
    id: "core", nameTh: "วิชาบังคับ", nameEn: "Core courses", requiredCredits: 12,
    completedCredits: 3, inProgressCredits: 3, plannedCredits: 3, status: "missing",
    matchedCourseCodes: [], courses: [], childGroups: [], ...overrides,
  };
}

const renderCourse = (record: PlannedCourseProgress) => <li key={record.code}>{record.code}</li>;

describe("CurriculumChecklist", () => {
  it("subtracts completed, current, and planned credits in the remaining column", () => {
    render(<CurriculumChecklist groups={[group()]} language="en" renderCourse={renderCourse} onFindCourses={vi.fn()} sourceHref={null} />);
    const row = screen.getByRole("button", { name: "Core courses" }).closest("tr")!;
    expect(within(row).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["12", "3", "3", "3", "3"]);
  });

  it("keeps credits in an unverified option pool without inventing a target", () => {
    render(<CurriculumChecklist groups={[group({ requiredCredits: undefined, isSelectablePool: true, targetUnconfirmed: true, courseCodes: ["A101", "A102"] })]}
      language="en" renderCourse={renderCourse} onFindCourses={vi.fn()} sourceHref={null} />);
    const row = screen.getByRole("button", { name: "Core courses" }).closest("tr")!;
    expect(within(row).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["—", "3", "3", "3", "—"]);
    fireEvent.click(screen.getByRole("button", { name: "Core courses" }));
    expect(screen.getByText("Target not verified in source")).toBeVisible();
  });

  it("does not call a planned group completed or hide outstanding course requirements", () => {
    const view = render(<CurriculumChecklist groups={[group({ requiredCredits: 9, status: "planned" })]} language="en" renderCourse={renderCourse} onFindCourses={vi.fn()} sourceHref={null} />);
    expect(screen.getByText("Plan covers target")).toBeVisible();
    view.rerender(<CurriculumChecklist groups={[group({ requiredCredits: 9, status: "missing" })]} language="en" renderCourse={renderCourse} onFindCourses={vi.fn()} sourceHref={null} />);
    expect(screen.queryByText("Plan covers target")).not.toBeInTheDocument();
    expect(screen.getByText("Review required courses")).toBeVisible();
  });
});
