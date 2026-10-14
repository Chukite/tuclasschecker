import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import ThemeToggle from "./ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = "light";
    delete document.documentElement.dataset.liquidGlass;
    window.localStorage.clear();
    window.localStorage.setItem("tu-class-check-liquid-glass", "on");
  });

  it("switches themes without restoring the retired Liquid Glass preference", () => {
    render(<ThemeToggle language="en" />);

    fireEvent.click(screen.getByRole("button", { name: "Use dark mode" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.liquidGlass).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "Use light mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.dataset.liquidGlass).toBeUndefined();
  });
});
