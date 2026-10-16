import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CurriculumCourse, GraduationProgress, RequirementGroupProgress, RequirementProgress } from "@/lib/curriculum";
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

function course(code: string, overrides: Partial<CurriculumCourse> = {}): CurriculumCourse {
  return {
    code, nameTh: `วิชา ${code}`, nameEn: `Subject ${code}`, credits: 3, category: "elective",
    groupTh: null, groupEn: null, majorHeading: null, page: 1, ...overrides,
  };
}

function group(overrides: Partial<RequirementGroupProgress> = {}): RequirementGroupProgress {
  return {
    id: "electives", nameTh: "วิชาเลือก", nameEn: "Elective credits", requiredCredits: 12,
    status: "missing", completedCredits: 0, inProgressCredits: 0, plannedCredits: 0,
    matchedCourseCodes: [], courses: [], childGroups: [], ...overrides,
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

  it("shows every remaining credit-group subject with names and planner actions", () => {
    const codes = Array.from({ length: 15 }, (_, index) => `B${101 + index}`);
    const data = progress([]);
    data.courseGroups = [group({ courseCodes: [...codes, "b 115", "B999"] })];
    data.courseProgress = [
      { code: "b 101", status: "completed" },
      { code: "B102", status: "in-progress" },
      { code: "B103", status: "planned" },
    ] as GraduationProgress["courseProgress"];
    render(<StudyPlanGaps language="en" progress={data} courseList={{
      sourceDocument: "source.pdf", courses: [...codes.map((code) => course(code)), course("b 115")],
    }} />);

    const subjects = screen.getByRole("list", { name: "Elective credits" });
    expect(within(subjects).getAllByRole("listitem")).toHaveLength(13);
    expect(within(subjects).queryByText("B101")).not.toBeInTheDocument();
    expect(within(subjects).queryByText("B102")).not.toBeInTheDocument();
    expect(within(subjects).queryByText("B103")).not.toBeInTheDocument();
    expect(within(subjects).getByText("Subject B115")).toBeVisible();
    expect(within(subjects).getByText("B999")).toBeVisible();
    expect(within(subjects).getByRole("link", { name: "Find this course: B115" })).toHaveAttribute("href", "/?course=B115&intent=find");
    expect(within(subjects).getByRole("link", { name: "Plan this course: B115" })).toHaveAttribute("href", "/?course=B115&intent=plan");
    fireEvent.click(screen.getByText("Elective credits").closest("summary")!);
    expect(subjects).not.toBeVisible();
  });

  it("includes descendant and prefix options while respecting inherited and conditional exclusions", () => {
    const data = progress([]);
    data.courseGroups = [
      group({ id: "parent", nameEn: "Major credits", requiredCredits: 30, excludeCourseCodes: ["b 102"], excludeCoursePrefixes: ["XX"], excludeCourseLevels: [400],
        childGroups: [group({ parentId: "parent", courseCodes: ["B101", "B102", "XX201", "B401"], coursePrefixes: ["CS"],
          conditionalCourseExclusions: [{ whenGroupId: "route", whenCourseCodes: ["R101"], excludeCourseCodes: ["CS202"] }],
        })],
      }),
      group({ id: "route", requiredCredits: 3, completedCredits: 3, matchedCourseCodes: ["r 101"] }),
    ];
    render(<StudyPlanGaps language="en" progress={data} courseList={{
      sourceDocument: "source.pdf", courses: ["B101", "B102", "XX201", "B401", "CS201", "CS202", "UN999"].map((code) => course(code)),
    }} />);

    for (const title of ["Major credits", "Elective credits"]) {
      const subjects = screen.getByRole("list", { name: title });
      expect(within(subjects).getAllByRole("listitem")).toHaveLength(2);
      expect(within(subjects).getByText("B101")).toBeVisible();
      expect(within(subjects).getByText("CS201")).toBeVisible();
    }
  });

  it("shows documented candidates for open electives with exclusions and a source reminder in Thai", () => {
    const data = progress([]);
    data.courseGroups = [group({ excludeCourseCodes: ["EL105"], excludeCoursePrefixes: ["TU"], manualOutsideCourseLevels: [200, 300] })];
    render(<StudyPlanGaps language="th" progress={data} sourceHref="https://example.test/curriculum" courseList={{
      sourceDocument: "source.pdf", courses: [...["EL105", "TU201", "B101", "B201", "B301", "B401"].map((code) => course(code)), course("B202", { category: "required" })],
    }} />);

    const subjects = screen.getByRole("list", { name: "วิชาเลือก" });
    expect(within(subjects).getAllByRole("listitem")).toHaveLength(2);
    expect(within(subjects).getByText("วิชา B201")).toBeVisible();
    expect(within(subjects).getByText("วิชา B301")).toBeVisible();
    expect(screen.getByText(/หมวดนี้อาจใช้วิชาอื่นได้ด้วย/)).toBeVisible();
    expect(within(subjects).getByRole("link", { name: "วางแผนวิชานี้: B301" })).toHaveAttribute("href", "/?course=B301&intent=plan");
  });

  it("keeps credit groups actionable when a curriculum does not list subject codes", () => {
    const data = progress([]);
    data.courseGroups = [group()];
    render(<StudyPlanGaps language="en" progress={data} sourceHref="https://example.test/curriculum" />);

    const disclosure = screen.getByText("Elective credits").closest("details")!;
    expect(within(disclosure).getByText(/No additional course codes are listed here/)).toBeVisible();
    expect(within(disclosure).getByRole("link", { name: "Open planner to add courses" })).toHaveAttribute("href", "/");
    expect(within(disclosure).getByRole("link", { name: "Open the curriculum source" })).toHaveAttribute("href", "https://example.test/curriculum");
  });

  it("expands prefix-based choices into all documented subjects", () => {
    render(<StudyPlanGaps language="en" progress={progress([
      requirement({ nameEn: "Prefix choices", courseCodes: ["B101"], coursePrefixes: ["B"], requiredCourses: 2,
        matchedCourseCodes: ["B101"], missingCourseCodes: [] }),
    ])} courseList={{ sourceDocument: "source.pdf", courses: ["B101", "B102", "B103", "C101"].map((code) => course(code)) }} />);
    fireEvent.click(screen.getByText("Prefix choices").closest("summary")!);
    const subjects = screen.getByRole("list", { name: "Prefix choices" });
    expect(within(subjects).getByText("Subject B102")).toBeVisible();
    expect(within(subjects).getByText("Subject B103")).toBeVisible();
    expect(within(subjects).queryByText("B101")).not.toBeInTheDocument();
    expect(within(subjects).queryByText("C101")).not.toBeInTheDocument();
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
