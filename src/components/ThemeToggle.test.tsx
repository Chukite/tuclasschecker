import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import ThemeToggle from "./ThemeToggle";

describe("ThemeToggle Liquid Glass behavior", () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = "light";
    document.documentElement.dataset.liquidGlass = "on";
    window.localStorage.clear();
    window.localStorage.setItem("tu-class-check-liquid-glass", "on");
  });

  it("turns Liquid Glass off in dark mode and restores it in light mode", () => {
    render(<ThemeToggle language="en" />);

    fireEvent.click(screen.getByRole("button", { name: "Use dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.liquidGlass).toBe("off");

    fireEvent.click(screen.getByRole("button", { name: "Use light mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.dataset.liquidGlass).toBe("on");
  });
});
