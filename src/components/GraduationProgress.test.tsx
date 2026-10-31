import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/appwrite";
import { courseGroupAssignmentKey, CURRICULUM_FACULTIES, CURRICULUM_PROGRAMS } from "@/lib/curriculum";
import type { PlannedCourse } from "@/lib/types";
import GraduationProgressView, { type GraduationProgressProps } from "./GraduationProgress";

function GraduationProgress(props: Omit<GraduationProgressProps, "catalog">) {
  return <GraduationProgressView {...props} catalog={{ faculties: CURRICULUM_FACULTIES, programs: CURRICULUM_PROGRAMS }} />;
}

const appwriteMocks = vi.hoisted(() => ({
  readAcademicProfile: vi.fn(),
  readCourseGroupAssignments: vi.fn(),
  readCourseProgress: vi.fn(),
  saveAcademicProfilePreference: vi.fn(),
  saveCourseGroupAssignmentsPreference: vi.fn(),
  saveCourseProgressPreference: vi.fn(),
}));

vi.mock("@/lib/appwrite", () => appwriteMocks);

function userWithPrefs(prefs: Record<string, unknown>) {
  return {
    $id: "student-1",
    email: "student@example.test",
    name: "Student",
    prefs,
  } as unknown as AuthUser;
}

function plannedCourse(
  code: string,
  credits: string,
  planYear: PlannedCourse["planYear"],
  planTerm: PlannedCourse["planTerm"],
): PlannedCourse {
  return {
    id: `${code}-${planYear}-${planTerm}`,
    academicYear: 2569,
    semester: planTerm,
    code,
    nameTh: code,
    nameEn: code,
    section: "001",
    credits,
    studyTime: "",
    testTime: "",
    campus: "",
    instructor: "",
    capacity: 0,
    enrolled: 0,
    available: 0,
    note: "",
    planYear,
    planTerm,
  };
}

describe("GraduationProgress", () => {
  beforeEach(() => {
    appwriteMocks.readAcademicProfile.mockImplementation((user: AuthUser | null) => ({
      facultyId: typeof user?.prefs?.facultyId === "string" ? user.prefs.facultyId : null,
      majorId: typeof user?.prefs?.majorId === "string" ? user.prefs.majorId : null,
      pathwayId: typeof user?.prefs?.pathwayId === "string" ? user.prefs.pathwayId : null,
      focusId: typeof user?.prefs?.focusId === "string" ? user.prefs.focusId : null,
      currentPlanYear: 1,
      currentPlanTerm: 1,
    }));
    appwriteMocks.readCourseProgress.mockImplementation((user: AuthUser | null) => {
      const statuses = user?.prefs?.courseProgress;
      return statuses && typeof statuses === "object" ? { ...statuses } : {};
    });
    appwriteMocks.readCourseGroupAssignments.mockImplementation((user: AuthUser | null) => {
      const assignments = user?.prefs?.courseGroupAssignments;
      return assignments && typeof assignments === "object" ? { ...assignments } : {};
    });
    appwriteMocks.saveAcademicProfilePreference.mockReset();
    appwriteMocks.saveCourseGroupAssignmentsPreference.mockReset();
    appwriteMocks.saveCourseProgressPreference.mockReset();
  });

  it("only appears for a signed-in user", () => {
    const { container } = render(
      <GraduationProgress courses={[]} language="th" onUserUpdated={vi.fn()} user={null} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("uses student-selected course statuses to show completed, current, future, and missing credits", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์")
    );
    expect(program).toBeDefined();

    render(
      <GraduationProgress
        courses={[
          plannedCourse("TU100", "3", 1, 1),
          plannedCourse("CN101", "3", 2, 1),
          plannedCourse("CN102", "1", 2, 2),
        ]}
        language="th"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({
          facultyId: "engineering",
          majorId: program?.id,
          pathwayId: null,
          currentPlanYear: 2,
          currentPlanTerm: 1,
          courseProgress: {
            TU100: "completed",
            CN101: "in-progress",
            CN102: "planned",
          },
        })}
      />,
    );

    expect(screen.getByRole("heading", { name: "ความคืบหน้าการสำเร็จการศึกษา" })).toBeInTheDocument();
    expect(screen.getByText("คณะวิศวกรรมศาสตร์")).toBeInTheDocument();
    expect(screen.getByText("146")).toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();
    expect(screen.getByText("ตรวจข้อกำหนดการสำเร็จการศึกษา")).toBeInTheDocument();
    expect(screen.getAllByText("TU122").length).toBeGreaterThan(0);
  });

  it("offers every normalized faculty when a profile has not been set", () => {
    render(
      <GraduationProgress
        courses={[]}
        language="en"
        mode="settings"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({})}
      />,
    );

    const faculty = screen.getByRole("combobox", { name: "Faculty / college" });
    expect(faculty).toBeInTheDocument();
    expect(faculty.querySelectorAll("option")).toHaveLength(27);
    expect(screen.queryByRole("combobox", { name: "Current study year" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Current term" })).not.toBeInTheDocument();
    expect(screen.getByText(/existing study plan automatically/i)).toBeInTheDocument();
  });

  it("opens the checklist first and supports keyboard navigation between report tasks", () => {
    const program = CURRICULUM_PROGRAMS.find((item) => item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"));
    render(<GraduationProgress courses={[plannedCourse("TU100", "3", 1, 1)]} language="en" onUserUpdated={vi.fn()}
      user={userWithPrefs({ facultyId: "engineering", majorId: program?.id, pathwayId: "eng-computer-project" })} />);

    const overview = screen.getByRole("tab", { name: /Curriculum overview/ });
    expect(overview).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("table")).toBeVisible();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    fireEvent.keyDown(overview, { key: "ArrowRight" });
    const courseTab = screen.getByRole("tab", { name: /Update courses/ });
    expect(courseTab).toHaveFocus();
    expect(screen.getByRole("searchbox")).toBeVisible();
    expect(fireEvent.keyDown(courseTab, { key: "Home", ctrlKey: true })).toBe(true);
    expect(courseTab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(courseTab, { key: "End" });
    expect(screen.getByRole("tab", { name: /What to take next/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "What's missing from your plan" })).toBeVisible();
    expect(appwriteMocks.saveCourseProgressPreference).not.toHaveBeenCalled();
  });

  it("takes the review action directly to unassigned courses across every term", () => {
    const program = CURRICULUM_PROGRAMS.find((item) => item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"));
    render(<GraduationProgress courses={[plannedCourse("XX999", "3", 1, 1), plannedCourse("YY999", "3", 2, 2), plannedCourse("TU100", "3", 1, 1)]}
      language="en" onUserUpdated={vi.fn()} user={userWithPrefs({ facultyId: "sociology", majorId: program?.id, pathwayId: "soc-anth-cohort-66-67", focusId: "sociology-emphasis" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Assign remaining courses" }));
    expect(screen.getByRole("combobox", { name: "Filter course status" })).toHaveValue("unmapped");
    expect(screen.getByRole("combobox", { name: "XX999 — Add to curriculum group" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "YY999 — Add to curriculum group" })).toBeVisible();
    expect(screen.queryByRole("combobox", { name: "TU100 — Course status" })).not.toBeInTheDocument();
    expect(appwriteMocks.saveCourseGroupAssignmentsPreference).not.toHaveBeenCalled();
  });

  it("reveals a search match even when its term was previously collapsed", () => {
    const program = CURRICULUM_PROGRAMS.find((item) => item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"));
    render(<GraduationProgress courses={[plannedCourse("TU100", "3", 1, 1), plannedCourse("CN101", "3", 1, 2)]}
      language="en" onUserUpdated={vi.fn()} user={userWithPrefs({ facultyId: "engineering", majorId: program?.id, pathwayId: "eng-computer-project" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Update my courses" }));
    const term = screen.getByRole("button", { name: /Term 2/ });
    fireEvent.click(term);
    fireEvent.click(term);
    expect(screen.queryByRole("combobox", { name: "CN101 — Course status" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "CN101" } });
    expect(screen.getByRole("combobox", { name: "CN101 — Course status" })).toBeVisible();
  });

  it("labels matching regular and special programs explicitly", () => {
    const view = render(
      <GraduationProgress
        courses={[]}
        language="en"
        mode="settings"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({ facultyId: "science" })}
      />,
    );
    const sciencePrograms = Array.from(
      screen.getByRole("combobox", { name: "Major / program" }).querySelectorAll("option"),
      (option) => option.textContent ?? "",
    );
    expect(sciencePrograms.some((name) => name.includes("Regular program"))).toBe(true);
    expect(sciencePrograms.some((name) => name.includes("Special program"))).toBe(true);

    view.unmount();
    render(
      <GraduationProgress
        courses={[]}
        language="en"
        mode="settings"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({ facultyId: "interdisciplinary" })}
      />,
    );
    const interdisciplinaryPrograms = Array.from(
      screen.getByRole("combobox", { name: "Major / program" }).querySelectorAll("option"),
      (option) => option.textContent ?? "",
    );
    expect(interdisciplinaryPrograms.some((name) => name.includes("วิทยาศาสตร์และนวัตกรรมข้อมูล") && name.includes("Special program"))).toBe(true);
  });

  it("shows the approved Nursing degree total and source course groups", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "nursing" && item.nameTh.includes("พยาบาลศาสตรบัณฑิต")
    );
    expect(program?.dataStatus).toBe("detailed");

    render(
      <GraduationProgress
        courses={[]}
        language="en"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({
          facultyId: "nursing",
          majorId: program?.id,
          pathwayId: null,
          currentPlanYear: 1,
          currentPlanTerm: 1,
        })}
      />,
    );

    expect(screen.getByText(/Degree credits required/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Professional foundation" })).toBeVisible();
    expect(screen.getAllByText("NS111").length).toBeGreaterThan(0);
  });

  it("shows exempted courses as completed without offering a changeable status", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "nursing" && item.nameTh.includes("พยาบาลศาสตรบัณฑิต")
    );

    render(
      <GraduationProgress
        courses={[]}
        exemptedCourses={[plannedCourse("NS111", "3", 1, 1)]}
        language="en"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({ facultyId: "nursing", majorId: program?.id })}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    const exemptedSection = screen.getByRole("region", { name: "Exempted courses" });
    expect(within(exemptedSection).getAllByText("NS111")).toHaveLength(2);
    expect(within(exemptedSection).getByText("Exempted")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "NS111 — Course status" })).not.toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();
  });

  it("shows a planned course inside the curriculum hierarchy", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    );
    expect(program?.dataStatus).toBe("pathway");

    render(
      <GraduationProgress
        courses={[plannedCourse("SA110", "3", 1, 1)]}
        language="en"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({
          facultyId: "sociology",
          majorId: program?.id,
          pathwayId: "soc-anth-cohort-66-67",
          focusId: "sociology-emphasis",
          currentPlanYear: 2,
          currentPlanTerm: 1,
          courseProgress: { SA110: "completed" },
        })}
      />,
    );

    const audit = within(screen.getByRole("region", { name: "Check credits by curriculum group" }));
    expect(audit.getByText("2.1.1 Shared required courses")).toBeInTheDocument();
    expect(audit.getByText("2.1 Major")).toBeInTheDocument();
    expect(screen.getAllByText("SA110").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2\. Specific courses/).length).toBeGreaterThan(0);
    expect(screen.queryByText("Current term")).not.toBeInTheDocument();
    fireEvent.click(audit.getByRole("button", { name: "2.1.1 Shared required courses" }));
    expect(audit.getByRole("combobox", { name: "SA110 — Course status" })).toHaveValue("completed");
  });

  it("saves a selected course status and immediately updates the completion total", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"),
    );
    const user = userWithPrefs({
      facultyId: "engineering",
      majorId: program?.id,
      pathwayId: null,
      courseProgress: {},
    });
    appwriteMocks.saveCourseProgressPreference.mockResolvedValue({
      ...user,
      prefs: { ...user.prefs, courseProgress: { TU100: "completed" } },
    });

    render(
      <GraduationProgress
        courses={[plannedCourse("TU100", "3", 1, 1)]}
        language="en"
        onUserUpdated={vi.fn()}
        user={user}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    const status = screen.getByRole("combobox", { name: "TU100 — Course status" });
    expect(status).toHaveValue("planned");
    fireEvent.click(screen.getByRole("button", { name: "TU100 — Course status" }));
    const customOption = (name: string) => screen.getAllByRole("option", { name })
      .find((option) => option.tagName === "BUTTON");
    expect(customOption("Completed")).toBeTruthy();
    expect(customOption("In progress")).toBeTruthy();
    expect(customOption("In your plan")).toBeTruthy();
    fireEvent.click(customOption("Completed") as HTMLElement);

    await waitFor(() => expect(appwriteMocks.saveCourseProgressPreference).toHaveBeenCalledWith(
      user,
      { TU100: "completed" },
    ));
    expect(await screen.findByText("2%")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "TU100 — Course status" })).toHaveValue("completed");
  });

  it("moves an unmapped planned course into a curriculum group", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    );
    const user = userWithPrefs({
      facultyId: "sociology",
      majorId: program?.id,
      pathwayId: "soc-anth-cohort-66-67",
      focusId: "sociology-emphasis",
      courseGroupAssignments: {},
    });
    const assignmentKey = courseGroupAssignmentKey(program!.id, "soc-anth-cohort-66-67", "sociology-emphasis", "XX999");
    appwriteMocks.saveCourseGroupAssignmentsPreference.mockResolvedValue({
      ...user,
      prefs: { ...user.prefs, courseGroupAssignments: { [assignmentKey]: "soc-anth-specific" } },
    });

    render(
      <GraduationProgress
        courses={[plannedCourse("XX999", "3", 1, 1)]}
        language="en"
        onUserUpdated={vi.fn()}
        user={user}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Assign remaining courses" }));
    const assign = screen.getByRole("combobox", { name: "XX999 — Add to curriculum group" });
    fireEvent.click(screen.getByRole("button", { name: "XX999 — Add to curriculum group" }));
    const groupOption = screen.getAllByRole("option", { name: "2. Specific courses" })
      .find((option) => option.tagName === "BUTTON");
    expect(groupOption).toBeTruthy();
    fireEvent.click(groupOption as HTMLElement);

    await waitFor(() => expect(appwriteMocks.saveCourseGroupAssignmentsPreference).toHaveBeenCalledWith(
      user,
      { [assignmentKey]: "soc-anth-specific" },
    ));
    expect(assign).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Curriculum overview/ }));
    expect(screen.getByText("2. Specific courses")).toBeInTheDocument();
  });

  it("lets a student correct a saved group, keeps the picker available, and resets an unmapped course", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    )!;
    const assignmentKey = courseGroupAssignmentKey(program.id, "soc-anth-cohort-66-67", "sociology-emphasis", "XX999");
    const otherKey = courseGroupAssignmentKey(program.id, "soc-anth-cohort-66-67", "sociology-emphasis", "YY999");
    const user = userWithPrefs({ facultyId: "sociology", majorId: program.id, pathwayId: "soc-anth-cohort-66-67", focusId: "sociology-emphasis",
      courseGroupAssignments: { [assignmentKey]: "soc-anth-specific", [otherKey]: "soc-anth-free-electives" } });
    appwriteMocks.saveCourseGroupAssignmentsPreference.mockImplementation(async (_user, assignments) => ({
      ...user, prefs: { ...user.prefs, courseGroupAssignments: assignments },
    }));
    render(<GraduationProgress courses={[plannedCourse("XX999", "3", 1, 1)]} language="en" user={user} onUserUpdated={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    expect(screen.getByRole("combobox", { name: "XX999 — Change course group" })).toHaveValue("soc-anth-specific");
    fireEvent.click(screen.getByRole("button", { name: "XX999 — Change course group" }));
    fireEvent.click(screen.getAllByRole("option", { name: "3. Free electives" }).find((option) => option.tagName === "BUTTON")!);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "XX999 — Change course group" })).toBeEnabled());
    expect(appwriteMocks.saveCourseGroupAssignmentsPreference).toHaveBeenLastCalledWith(user,
      { [assignmentKey]: "soc-anth-free-electives", [otherKey]: "soc-anth-free-electives" });
    expect(screen.getByRole("combobox", { name: "XX999 — Change course group" })).toHaveValue("soc-anth-free-electives");
    fireEvent.click(screen.getByRole("tab", { name: /Curriculum overview/ }));
    const specificRow = screen.getByRole("button", { name: /^2\. Specific courses/ }).closest("tr")!;
    const freeRow = screen.getByRole("button", { name: "3. Free electives" }).closest("tr")!;
    expect(within(specificRow).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["87", "0", "0", "0", "87"]);
    expect(within(freeRow).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["12", "0", "0", "3", "9"]);
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    fireEvent.click(screen.getByRole("button", { name: "XX999 — Change course group" }));
    fireEvent.click(screen.getAllByRole("option", { name: "Reset to curriculum match" }).find((option) => option.tagName === "BUTTON")!);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "XX999 — Add to curriculum group" })).toBeEnabled());
    expect(appwriteMocks.saveCourseGroupAssignmentsPreference).toHaveBeenLastCalledWith(user, { [otherKey]: "soc-anth-free-electives" });
    expect(screen.getByRole("combobox", { name: "XX999 — Add to curriculum group" })).toHaveValue("");
  });

  it("can change an automatically matched course from the checklist and restore its original match", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    )!;
    const user = userWithPrefs({ facultyId: "sociology", majorId: program.id, pathwayId: "soc-anth-cohort-66-67", focusId: "sociology-emphasis" });
    const assignmentKey = courseGroupAssignmentKey(program.id, "soc-anth-cohort-66-67", "sociology-emphasis", "SA110");
    appwriteMocks.saveCourseGroupAssignmentsPreference.mockImplementation(async (_user, assignments) => ({
      ...user, prefs: { ...user.prefs, courseGroupAssignments: assignments },
    }));
    render(<GraduationProgress courses={[plannedCourse("SA110", "3", 1, 1)]} language="en" user={user} onUserUpdated={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "2.1.1 Shared required courses" }));
    expect(screen.getByRole("combobox", { name: "SA110 — Change course group" })).toHaveValue("soc-anth-major-common");
    fireEvent.change(screen.getByRole("combobox", { name: "SA110 — Change course group" }), { target: { value: "soc-anth-free-electives" } });
    await waitFor(() => expect(appwriteMocks.saveCourseGroupAssignmentsPreference).toHaveBeenCalledWith(user, { [assignmentKey]: "soc-anth-free-electives" }));
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "SA110 — Change course group" })).toBeEnabled());
    expect(screen.getByRole("combobox", { name: "SA110 — Change course group" })).toHaveValue("soc-anth-free-electives");
    fireEvent.change(screen.getByRole("combobox", { name: "SA110 — Change course group" }), { target: { value: "" } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: "SA110 — Change course group" })).toBeEnabled());
    expect(appwriteMocks.saveCourseGroupAssignmentsPreference).toHaveBeenLastCalledWith(user, {});
    expect(screen.getByRole("combobox", { name: "SA110 — Change course group" })).toHaveValue("soc-anth-major-common");
  });

  it("restores the saved group and shows an error when a correction cannot be saved", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    )!;
    const assignmentKey = courseGroupAssignmentKey(program.id, "soc-anth-cohort-66-67", "sociology-emphasis", "XX999");
    const user = userWithPrefs({ facultyId: "sociology", majorId: program.id, pathwayId: "soc-anth-cohort-66-67", focusId: "sociology-emphasis",
      courseGroupAssignments: { [assignmentKey]: "soc-anth-specific" } });
    appwriteMocks.saveCourseGroupAssignmentsPreference.mockRejectedValueOnce(new Error("offline"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const onUserUpdated = vi.fn();
    render(<GraduationProgress courses={[plannedCourse("XX999", "3", 1, 1)]} language="en" user={user} onUserUpdated={onUserUpdated} />);
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    const picker = screen.getByRole("combobox", { name: "XX999 — Change course group" });
    expect(Array.from(picker.querySelectorAll("option"), (option) => option.value)).not.toContain("soc-anth-major-common");
    fireEvent.change(picker, { target: { value: "soc-anth-free-electives" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("The course could not be moved");
    expect(screen.getByRole("combobox", { name: "XX999 — Change course group" })).toHaveValue("soc-anth-specific");
    expect(onUserUpdated).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });

  it("combines course search and status filters and clears an empty result", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"),
    );
    render(<GraduationProgress
      courses={[plannedCourse("TU100", "3", 1, 1), plannedCourse("CN101", "3", 1, 2)]}
      language="en" onUserUpdated={vi.fn()}
      user={userWithPrefs({ facultyId: "engineering", majorId: program?.id, courseProgress: { TU100: "completed" } })}
    />);

    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tu 100" } });
    expect(screen.getByRole("combobox", { name: "TU100 — Course status" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "CN101 — Course status" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Filter course status" }), { target: { value: "planned" } });
    expect(screen.getByText("No courses match your search")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "TU100 — Course status" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Term 2/ }));
    expect(screen.getByRole("combobox", { name: "CN101 — Course status" })).toBeInTheDocument();
  });

  it("keeps failed status updates visible and restores the saved status", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"),
    );
    appwriteMocks.saveCourseProgressPreference.mockRejectedValueOnce(new Error("offline"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<GraduationProgress courses={[plannedCourse("TU100", "3", 1, 1)]}
      language="en" onUserUpdated={vi.fn()}
      user={userWithPrefs({ facultyId: "engineering", majorId: program?.id })} />);
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    fireEvent.change(screen.getByRole("combobox", { name: "TU100 — Course status" }), { target: { value: "completed" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("The course status could not be saved");
    expect(screen.getByRole("combobox", { name: "TU100 — Course status" })).toHaveValue("planned");
    errorLog.mockRestore();
  });

  it("requires a route when a curriculum has route-dependent credit totals", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "architecture" && item.nameEn.includes("Interior Architecture"),
    );
    expect(program?.dataStatus).toBe("pathway");
    expect(program?.pathways.map((pathway) => pathway.totalCredits)).toEqual([138, 144]);

    render(
      <GraduationProgress
        courses={[]}
        language="en"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({
          facultyId: "architecture",
          majorId: program?.id,
          pathwayId: null,
          currentPlanYear: 1,
          currentPlanTerm: 1,
        })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit faculty and program" }));
    const pathway = screen.getByRole("combobox", { name: "Pathway / route" });
    expect(pathway.querySelectorAll("option")).toHaveLength(3);
    expect(screen.getAllByText("Select a curriculum route").length).toBeGreaterThan(0);
  });

  it("requires an explicit Sociology entrant cohort before tracking its cohort-specific requirements", () => {
    const program = CURRICULUM_PROGRAMS.find((item) => item.id === "sociology-454c741b4a3d")!;
    render(<GraduationProgress courses={[]} language="en" onUserUpdated={vi.fn()}
      user={userWithPrefs({ facultyId: "sociology", majorId: program.id, focusId: "sociology-emphasis" })} />);
    expect(screen.getByText("Choose a curriculum route to start tracking")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit faculty and program" }));
    const cohort = screen.getByRole("combobox", { name: "Pathway / route" });
    expect(Array.from(cohort.querySelectorAll("option"), (option) => option.textContent)).toEqual([
      "Select a curriculum route", "Entrants 66–67 · 129", "Entrants 68–69 · 129",
    ]);
    expect(cohort).toHaveValue("");
    expect(appwriteMocks.saveAcademicProfilePreference).not.toHaveBeenCalled();
  });

  it("offers a source-backed emphasis selector only for programs that publish one", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    );
    expect(program?.focusOptions?.map((focus) => focus.id)).toEqual([
      "sociology-emphasis",
      "anthropology-emphasis",
      "museum-cultural-heritage-emphasis",
    ]);

    render(
      <GraduationProgress
        courses={[]}
        language="en"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({
          facultyId: "sociology",
          majorId: program?.id,
          focusId: null,
        })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit faculty and program" }));
    const focus = screen.getByRole("combobox", { name: "Focus / concentration" });
    expect(focus.querySelectorAll("option")).toHaveLength(4);
    expect(focus).toHaveValue("");
    expect(screen.getAllByText("Select your focus or concentration").length).toBeGreaterThan(0);
  });

  it("opens the academic profile editor inline on the report page", () => {
    const program = CURRICULUM_PROGRAMS.find((item) =>
      item.facultyId === "sociology" && item.nameTh.includes("สังคมวิทยาและมานุษยวิทยา"),
    );
    render(
      <GraduationProgress
        courses={[]}
        language="en"
        onUserUpdated={vi.fn()}
        user={userWithPrefs({
          facultyId: "sociology",
          majorId: program?.id,
          pathwayId: "soc-anth-cohort-66-67",
          focusId: "sociology-emphasis",
        })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit faculty and program" }));

    expect(screen.getByRole("combobox", { name: "Faculty / college" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Major / program" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Focus / concentration" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit faculty and program" })).not.toBeInTheDocument();
  });

  it("includes plan gaps for every faculty and major, including programs awaiting configuration", () => {
    const faculties = new Set<string>();
    // Match the server environment: JSDOM's document would activate client
    // portals, which renderToStaticMarkup cannot render.
    vi.stubGlobal("document", undefined);
    try {
      for (const program of CURRICULUM_PROGRAMS) {
        faculties.add(program.facultyId);
        const markup = renderToStaticMarkup(<GraduationProgress
          courses={[]} language="en" onUserUpdated={vi.fn()}
          user={userWithPrefs({ facultyId: program.facultyId, majorId: program.id })}
        />);
        expect(markup, program.id).toContain('id="study-plan-gaps-title"');
        expect(markup, program.id).not.toContain('id="academic-history-title"');
      }
    } finally {
      vi.unstubAllGlobals();
    }
    expect(faculties.size).toBe(26);
    expect(CURRICULUM_PROGRAMS).toHaveLength(163);
  });

  it("uses plan courses without reading saved history credits", () => {
    const program = CURRICULUM_PROGRAMS.find((item) => item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"));
    render(<GraduationProgress courses={[plannedCourse("TU100", "3", 1, 1)]}
      language="en" onUserUpdated={vi.fn()}
      user={userWithPrefs({ facultyId: "engineering", majorId: program?.id, academicHistory: [
        { id: "legacy", code: "XX999", name: "Legacy history", credits: 99, status: "completed" },
      ] })} />);
    expect(screen.queryByRole("heading", { name: "Academic history" })).not.toBeInTheDocument();
    expect(screen.queryByText("Legacy history")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    expect(within(screen.getByRole("region", { name: "My courses" })).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("0%")).toBeVisible();
  });

  it("updates a term using custom controls and saves only course statuses", async () => {
    const program = CURRICULUM_PROGRAMS.find((item) => item.facultyId === "engineering" && item.nameTh.includes("วิศวกรรมคอมพิวเตอร์"));
    const user = userWithPrefs({ facultyId: "engineering", majorId: program?.id });
    appwriteMocks.saveCourseProgressPreference.mockResolvedValue(user);
    render(<GraduationProgress courses={[plannedCourse("TU100", "3", 1, 1), plannedCourse("TU101", "3", 1, 1)]}
      language="en" onUserUpdated={vi.fn()} user={user} />);
    fireEvent.click(screen.getByRole("tab", { name: /Update courses/ }));
    fireEvent.click(screen.getByText("Change an entire term’s status"));
    fireEvent.click(screen.getByRole("button", { name: "Status for every course · 1-1" }));
    fireEvent.click(within(screen.getByRole("listbox", { name: "Status for every course · 1-1" })).getByRole("option", { name: "Completed" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply to this term" }));
    await waitFor(() => expect(appwriteMocks.saveCourseProgressPreference).toHaveBeenCalledWith(user, { TU100: "completed", TU101: "completed" }));
  });
});
