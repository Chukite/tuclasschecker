import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CustomSelect from "./CustomSelect";

const options = [
  { value: "planned", label: "Future plan" },
  { value: "active", label: "In progress" },
  { value: "completed", label: "Completed" },
];

describe("CustomSelect keyboard interaction", () => {
  it.each(["inline", "viewport"] as const)("supports keyboard navigation and Escape in a %s popup", (popupLayer) => {
    render(<CustomSelect aria-label="Course status" value="planned" onChange={vi.fn()} options={options} popupLayer={popupLayer} />);
    const trigger = screen.getByRole("button", { name: "Course status" });
    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    const popup = screen.getByRole("listbox", { name: "Course status" });
    expect(within(popup).getByRole("option", { name: "Completed" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Home" });
    expect(within(popup).getByRole("option", { name: "Future plan" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(within(popup).getByRole("option", { name: "In progress" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("supports typing to find an option and restores focus after selection", () => {
    const onChange = vi.fn();
    render(<CustomSelect aria-label="Course status" value="planned" onChange={onChange} options={options} />);
    const trigger = screen.getByRole("button", { name: "Course status" });
    fireEvent.click(trigger);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "c" });
    const completed = within(screen.getByRole("listbox")).getByRole("option", { name: "Completed" });
    expect(completed).toHaveFocus();
    fireEvent.click(completed);
    expect(onChange).toHaveBeenCalledWith("completed");
    expect(trigger).toHaveFocus();
    expect(trigger.tabIndex).toBe(0);
    expect(screen.getByRole("combobox")).toHaveAttribute("tabindex", "-1");
  });
});
