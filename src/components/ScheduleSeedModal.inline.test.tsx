import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createScheduleSeed } from "@/lib/schedule-seed";
import type { PlannedCourse } from "@/lib/types";
import ScheduleSeedModal from "./ScheduleSeedModal";

const course: PlannedCourse = {
  id: "demo-tu100", academicYear: 2569, semester: 1, code: "TU100", nameTh: "TU100", nameEn: "TU100",
  section: "001", credits: "3", studyTime: "", testTime: "", campus: "", instructor: "",
  capacity: 40, enrolled: 20, available: 20, note: "", planYear: 1, planTerm: 1,
};

describe("inline schedule sharing", () => {
  it("stays in its container without locking the page or taking focus", () => {
    const onClose = () => { throw new Error("An inline preview must not close on Escape"); };
    const { container } = render(<>
      <button type="button">Outside control</button>
      <ScheduleSeedModal courses={[course]} inline isOpen language="en" onClose={onClose} onImport={() => {}} />
    </>);
    const outside = screen.getByRole("button", { name: "Outside control" });
    outside.focus();
    expect(container.querySelector('[role="region"]')).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(outside).toHaveFocus();
  });

  it("renders a supplied Seed in the real import form", () => {
    const seed = createScheduleSeed([course]);
    render(<ScheduleSeedModal courses={[course]} initialMode="import" initialSeed={seed} inline isOpen language="en" onClose={() => {}} onImport={() => {}} />);
    expect(screen.getByRole("textbox", { name: "Paste a seed or share link" })).toHaveValue(seed);
    expect(screen.getByRole("status")).toHaveTextContent("Seed ready · 1 course");
  });
});
