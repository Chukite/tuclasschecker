import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createScheduleSeed, createScheduleShareUrl, MAX_SEED_COURSES } from "@/lib/schedule-seed";
import type { PlannedCourse } from "@/lib/types";
import ScheduleSeedModal from "./ScheduleSeedModal";

const sharedCourse: PlannedCourse = {
  id: "el105-910001",
  academicYear: 2569,
  semester: 1,
  code: "EL105",
  nameTh: "ภาษาอังกฤษพื้นฐาน",
  nameEn: "Foundation English",
  section: "910001",
  credits: "3",
  studyTime: "MON 09:00-10:00 SC101",
  testTime: "",
  campus: "RANGSIT",
  instructor: "Instructor",
  capacity: 30,
  enrolled: 20,
  available: 10,
  note: "",
  planYear: 3,
  planTerm: 2,
};

const props = {
  courses: [sharedCourse],
  isOpen: true,
  language: "en" as const,
  onClose: vi.fn(),
  onImport: vi.fn(),
};
const writeText = vi.fn();
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

beforeEach(() => {
  vi.clearAllMocks();
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});

afterEach(() => {
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

describe("ScheduleSeedModal sharing", () => {
  it("exports compact seeds and copies a share link", async () => {
    render(<ScheduleSeedModal {...props} />);
    const code = screen.getByRole("textbox", { name: "Seed code" }) as HTMLTextAreaElement;
    expect(code.value).toBe(createScheduleSeed([sharedCourse]));

    fireEvent.click(screen.getByRole("button", { name: "Copy Share Link" }));
    await screen.findByText("Share link copied");
    expect(writeText).toHaveBeenCalledWith(createScheduleShareUrl(window.location.origin, code.value));
  });

  it("offers the exact share URL for manual copying when clipboard access fails", async () => {
    writeText.mockRejectedValue(new Error("Clipboard unavailable"));
    render(<ScheduleSeedModal {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Share Link" }));

    const fallback = await screen.findByRole("textbox", { name: "Text to copy" }) as HTMLTextAreaElement;
    expect(fallback.value).toBe(createScheduleShareUrl(window.location.origin, createScheduleSeed([sharedCourse])));
    expect(fallback).toHaveFocus();
    expect(fallback.selectionStart).toBe(0);
    expect(fallback.selectionEnd).toBe(fallback.value.length);
    expect(screen.getByRole("alert")).toHaveTextContent("Automatic copying is unavailable");
  });

  it("shows a useful empty state and disables sharing for empty plans", () => {
    render(<ScheduleSeedModal {...props} courses={[]} />);
    expect(screen.getByText("Add planned or exempted courses to start sharing.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy Share Link" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copy Seed" })).toBeDisabled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("handles export limits without crashing the planner", () => {
    render(<ScheduleSeedModal {...props} courses={Array.from({ length: MAX_SEED_COURSES + 1 }, () => sharedCourse)} />);
    expect(screen.getByRole("alert")).toHaveTextContent(`A seed can contain up to ${MAX_SEED_COURSES} courses`);
    expect(screen.getByRole("button", { name: "Copy Share Link" })).toBeDisabled();
    expect(screen.getByRole("tab", { name: "Import plan" })).toBeEnabled();
  });
});

describe("ScheduleSeedModal import", () => {
  it.each([1, 2] as const)("recognizes pasted share links in version %i before opening the review", (version) => {
    render(<ScheduleSeedModal {...props} initialMode="import" />);
    const input = screen.getByRole("textbox", { name: "Paste a seed or share link" });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: createScheduleShareUrl("https://sender.example", createScheduleSeed([sharedCourse], { version })) } });

    expect(screen.getByRole("status")).toHaveTextContent("Seed ready · 1 course");
    expect(screen.getByRole("button", { name: "Review before importing" })).toBeEnabled();
    expect(props.onImport).not.toHaveBeenCalled();
  });

  it("still allows imports when the current plan exceeds the export limit", () => {
    render(<ScheduleSeedModal {...props} courses={Array.from({ length: MAX_SEED_COURSES + 1 }, () => sharedCourse)} initialMode="import" />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: createScheduleSeed([sharedCourse]) } });
    expect(screen.getByRole("status")).toHaveTextContent("Seed ready · 1 course");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["TUCC99.abc", "This seed version is not supported"],
    ["not-a-seed", "Paste the complete code or share link"],
    [createScheduleSeed([]), "This seed has no courses to import"],
  ])("explains invalid input %s and clears the error after editing", (value, expected) => {
    render(<ScheduleSeedModal {...props} initialMode="import" />);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Review before importing" }));
    expect(screen.getByRole("alert")).toHaveTextContent(expected);
    expect(input).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(input, { target: { value: createScheduleSeed([sharedCourse]) } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("starts a fresh session when reopened", () => {
    const { rerender } = render(<ScheduleSeedModal {...props} initialMode="import" />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "old input" } });
    rerender(<ScheduleSeedModal {...props} initialMode="import" isOpen={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rerender(<ScheduleSeedModal {...props} initialMode="import" />);
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});

describe("ScheduleSeedModal keyboard navigation", () => {
  it("supports arrow navigation between tabs and traps focus inside the dialog", () => {
    render(<ScheduleSeedModal {...props} />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "Share plan" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Import plan" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Import plan" })).toHaveAttribute("aria-selected", "true");

    fireEvent.change(screen.getByRole("textbox"), { target: { value: createScheduleSeed([sharedCourse]) } });
    const first = screen.getByRole("button", { name: "Close" });
    const last = screen.getByRole("button", { name: "Review before importing" });
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(first).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("restores the previous focus and page scrolling when closed", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const previousOverflow = document.body.style.overflow;
    const { unmount } = render(<ScheduleSeedModal {...props} />);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    await waitFor(() => expect(opener).toHaveFocus());
    expect(document.body.style.overflow).toBe(previousOverflow);
    opener.remove();
  });
});
