import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HowToModal from "./HowToModal";
import GuideVisual from "./GuideVisual";
import HowToPage from "./HowToPage";
import { scopedStorageKey } from "@/lib/schedule-storage";

vi.mock("@/components/Motion", async (importOriginal) => ({ ...(await importOriginal<typeof import("./Motion")>()), MotionPresence: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/SiteNavbar", () => ({ default: ({ children }: { children: ReactNode }) => <header>{children}</header> }));
vi.mock("@/components/ThemeToggle", () => ({ default: () => <button type="button">Theme</button> }));

beforeEach(() => { localStorage.clear(); });

describe("quick how-to guide", () => {
  it("walks through the planner topics, with links to the full guide in the same language", () => {
    const close = vi.fn();
    render(<HowToModal dontShowAgain={false} isOpen language="en" onClose={close} onDontShowAgainChange={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Open the full guide" })).toHaveAttribute("href", "/how-to-use?lang=en");
    fireEvent.click(screen.getByRole("button", { name: "Step 4: Progress" }));
    expect(screen.getByRole("heading", { name: "See what your degree still needs" })).toBeVisible();
    expect(screen.getByRole("link", { name: "See the detailed instructions" })).toHaveAttribute("href", "/how-to-use?lang=en#report");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Start planning" }));
    expect(close).toHaveBeenCalledOnce();
  });

  it("keeps focus inside, closes on Escape, and restores focus, scrolling, and the background", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const close = vi.fn();
    const { rerender, unmount } = render(<HowToModal dontShowAgain={false} isOpen language="en" onClose={close} onDontShowAgainChange={vi.fn()} />);
    const closeButton = screen.getByRole("button", { name: "Close how-to guide" });
    expect(closeButton).toHaveFocus();
    const focusable = Array.from(screen.getByRole("dialog").querySelectorAll<HTMLElement>("*")).filter((element) => element.tabIndex >= 0 && !element.hasAttribute("disabled"));
    expect(focusable[0]).toBe(screen.getByRole("link", { name: "Open the full guide" }));
    expect(focusable[focusable.length - 1]).toBe(screen.getByRole("button", { name: "Next" }));
    expect(document.body.style.overflow).toBe("hidden");
    expect(opener.inert).toBe(true);
    focusable[0].focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(focusable[0]).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
    rerender(<HowToModal dontShowAgain={false} isOpen={false} language="en" onClose={close} onDontShowAgainChange={vi.fn()} />);
    expect(opener).toHaveFocus();
    expect(opener.inert).not.toBe(true);
    expect(document.body.style.overflow).toBe("");
    unmount();
    opener.remove();
  });
});

describe("practice examples", () => {
  it("adds and resets a sample course while preserving the saved plan", () => {
    const savedPlan = '[{"code":"CS101","planYear":3}]';
    localStorage.setItem(scopedStorageKey("schedule"), savedPlan);
    render(<GuideVisual scene="plan" language="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Add to schedule" }));
    expect(screen.getByRole("button", { name: /Course details: EL105/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Reset example" }));
    expect(screen.getByRole("button", { name: "Add to schedule" })).toBeVisible();
    expect(localStorage.getItem(scopedStorageKey("schedule"))).toBe(savedPlan);
  });

  it("resolves the sample clash by switching the section", () => {
    render(<GuideVisual scene="conflicts" language="en" />);
    expect(screen.getByRole("alert")).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: "Switch to section 910002" }));
    expect(screen.getByText("Schedule looks good")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("distinguishes earned credits from planned and in-progress credits", () => {
    render(<GuideVisual scene="report" language="en" />);
    fireEvent.change(screen.getByRole("combobox", { name: "EL105 — Course status" }), { target: { value: "in-progress" } });
    expect(screen.getByRole("img", { name: /Completed: 0, In progress: 3/ })).toBeVisible();
    fireEvent.change(screen.getByRole("combobox", { name: "EL105 — Course status" }), { target: { value: "completed" } });
    expect(screen.getByRole("img", { name: /Completed: 3, In progress: 0/ })).toBeVisible();
  });

  it("uses the sharing dialog to preview a seed before import", () => {
    render(<GuideVisual scene="sharing" language="en" />);
    fireEvent.click(screen.getByRole("tab", { name: "Import plan" }));
    expect(screen.getByRole("textbox")).toBeVisible();
    expect(localStorage.getItem(scopedStorageKey("schedule"))).toBeNull();
  });
});

describe("complete how-to guide", () => {
  it("searches both languages, handles no results, and restores all topics", () => {
    render(<HowToPage initialLanguage="en" />);
    const contents = screen.getByRole("navigation", { name: "Guide contents" });
    expect(within(contents).getAllByRole("link")).toHaveLength(11);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "กำลังเรียน" } });
    expect(screen.getByRole("heading", { name: "Set up your study report" })).toBeVisible();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no-such-guide-topic" } });
    expect(screen.getByRole("heading", { name: "No matching topics yet" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show all topics" }));
    expect(within(contents).getAllByRole("link")).toHaveLength(11);
  });
});
