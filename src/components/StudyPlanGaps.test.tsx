import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GraduationProgress, RequirementProgress } from "@/lib/curriculum";
import StudyPlanGaps from "./StudyPlanGaps";

function requirement(overrides: Partial<RequirementProgress>): RequirementProgress {
  return {
    id: "core", nameTh: "วิชาบังคับ", nameEn: "Core courses", type: "courses",
    courseCodes: ["A101", "A102"], status: "missing", completedCredits: 0,
    inProgressCredits: 0, plannedCredits: 3, matchedCourseCodes: ["A101"],
    missingCourseCodes: ["A102"], courseStatusByCode: { A101: "planned" }, satisfiedCourses: 1,
    ...overrides,
  };
}

function progress(requirements: RequirementProgress[]): GraduationProgress {
  return {
    totalCredits: 120, completedCredits: 0, inProgressCredits: 0, plannedCredits: 3,
    remainingCredits: 117, completionPercentage: 0, requirements,
    completedRequirements: [], outstandingRequirements: requirements, courseProgress: [], courseGroups: [],
  };
}

describe("StudyPlanGaps", () => {
  it("shows absent required codes without treating every elective option as required", () => {
    render(<StudyPlanGaps language="en" progress={progress([
      requirement({}),
      requirement({ id: "choice", nameEn: "Electives", requiredCourses: 2,
        courseCodes: ["B101", "B102", "B103"], matchedCourseCodes: ["B101"], missingCourseCodes: ["B102", "B103"] }),
    ])} />);
    const core = screen.getByRole("list", { name: "Core courses" });
    expect(within(core).getByText("A102")).toBeVisible();
    expect(within(core).queryByText("A101")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Electives").closest("summary")!);
    expect(screen.getByText("Choose 1 course")).toBeVisible();
    expect(screen.getByText(/You do not need every course/)).toBeVisible();
    expect(within(screen.getByRole("list", { name: "Electives" })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("does not report unused options as gaps after the choice quota is already planned", () => {
    render(<StudyPlanGaps language="en" progress={progress([
      requirement({ requiredCourses: 2, courseCodes: ["B101", "B102", "B103"],
        matchedCourseCodes: ["B101", "B102"], missingCourseCodes: ["B103"], status: "planned" }),
    ])} />);
    expect(screen.queryByText("B103")).not.toBeInTheDocument();
    expect(screen.getByText("All listed required courses are in your plan")).toBeVisible();
    expect(screen.getByText(/does not mean a course is completed/)).toBeVisible();
  });

  it("subtracts all scheduled credits and avoids repeating parent credit gaps", () => {
    const data = progress([]);
    const leaf = {
      id: "electives", nameTh: "วิชาเลือก", nameEn: "Elective credits", requiredCredits: 12,
      status: "missing" as const, completedCredits: 3, inProgressCredits: 3, plannedCredits: 3,
      matchedCourseCodes: [], courses: [], childGroups: [],
    };
    data.courseGroups = [{ ...leaf, id: "parent", nameEn: "Parent group", childGroups: [leaf] }];
    render(<StudyPlanGaps language="en" progress={data} />);
    expect(screen.getByText("3 credits")).toBeVisible();
    expect(screen.getByText("Elective credits")).toBeVisible();
    expect(screen.queryByText("Parent group")).not.toBeInTheDocument();
    expect(screen.getByText(/complete required-course list is not available/)).toBeVisible();
    expect(screen.queryByText("All listed required courses are in your plan")).not.toBeInTheDocument();
  });

  it("shows the verified degree credit gap when group requirements are unavailable", () => {
    render(<StudyPlanGaps language="en" progress={progress([])} />);
    expect(screen.getByText("117 credits")).toBeVisible();
    expect(screen.getByText("Total degree credits")).toBeVisible();
    expect(screen.queryByText("All listed required courses are in your plan")).not.toBeInTheDocument();
  });

  it("keeps an unsourced program useful without claiming a credit target or completion", () => {
    render(<StudyPlanGaps language="en" progress={{ ...progress([]), totalCredits: null, remainingCredits: null }} sourceHref="https://example.test/curriculum" />);
    expect(screen.getByRole("heading", { name: "What's missing from your plan" })).toBeVisible();
    expect(screen.getByText(/A verified credit target is not available/)).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Open the curriculum source" })[0]).toHaveAttribute("href", "https://example.test/curriculum");
    expect(screen.queryByText(/Your plan covers/)).not.toBeInTheDocument();
  });

  it("offers course actions for source lists and excludes courses already planned", () => {
    const data = progress([]);
    data.courseProgress = [{ code: "a 101" }] as GraduationProgress["courseProgress"];
    render(<StudyPlanGaps language="en" progress={data} courseList={{
      sourceDocument: "source.pdf", courses: [
        { code: "A101", nameEn: "Already planned", nameTh: null, credits: 3, category: "required", groupTh: null, groupEn: null, majorHeading: null, page: 1 },
        { code: "A102", nameEn: "Required foundation", nameTh: null, credits: 3, category: "required", groupTh: null, groupEn: null, majorHeading: null, page: 1 },
        { code: "B101", nameEn: "Optional course", nameTh: null, credits: 3, category: "elective", groupTh: null, groupEn: null, majorHeading: null, page: 1 },
      ],
    }} />);
    expect(screen.queryByText("Already planned")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Courses found in the curriculum source").closest("summary")!);
    expect(screen.getByText("Required foundation")).toBeVisible();
    expect(screen.getByRole("link", { name: "Find this course: A102" })).toHaveAttribute("href", "/?course=A102&intent=find");
    expect(screen.getByRole("link", { name: "Plan this course: A102" })).toHaveAttribute("href", "/?course=A102&intent=plan");
    expect(screen.getByText("Optional course")).toBeInTheDocument();
  });

  it("does not label course offerings as required degree courses", () => {
    render(<StudyPlanGaps language="en" progress={progress([])} courseList={{
      sourceDocument: "offerings.pdf", sourceKind: "course-offering", courses: [
        { code: "A102", nameEn: "Offered course", nameTh: null, credits: 3, category: "required", groupTh: null, groupEn: null, majorHeading: null, page: 1 },
      ],
    }} />);
    fireEvent.click(screen.getByText("Courses found in the curriculum source").closest("summary")!);
    expect(screen.getByText("Courses offered in this source")).toBeVisible();
    expect(screen.queryByText("Courses marked required in the source and not yet in your plan")).not.toBeInTheDocument();
  });

  it("asks for a route before reporting gaps for a route-dependent program", () => {
    const onConfigure = vi.fn();
    render(<StudyPlanGaps language="en" progress={progress([requirement({})])} configurationRequired onConfigure={onConfigure} />);
    expect(screen.getByRole("heading", { name: "What's missing from your plan" })).toBeVisible();
    expect(screen.queryByText("A102")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Choose curriculum options" }));
    expect(onConfigure).toHaveBeenCalledOnce();
  });

  it.each([undefined, 12])("keeps a parent credit target when child quotas do not cover it (%s)", (childTarget) => {
    const data = progress([]);
    const group = {
      id: "parent", nameTh: "วิชาเฉพาะ", nameEn: "Specific credits", requiredCredits: 30,
      status: "missing" as const, completedCredits: 3, inProgressCredits: 3, plannedCredits: 3,
      matchedCourseCodes: [], courses: [], childGroups: [],
    };
    data.courseGroups = [{ ...group, childGroups: [{ ...group, id: "child", nameEn: "Source heading", requiredCredits: childTarget }] }];
    render(<StudyPlanGaps language="en" progress={data} />);
    expect(screen.getByText("21 credits")).toBeVisible();
    expect(screen.getByText("Specific credits")).toBeVisible();
  });
});
