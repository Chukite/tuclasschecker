import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import UnderUpdatePage from "./UnderUpdatePage";

describe("under-update message", () => {
  it("shows the saved administrator message as plain text", () => {
    render(<UnderUpdatePage message="Back at 18:00 <script>alert(1)</script>" />);
    expect(screen.getByText("Back at 18:00 <script>alert(1)</script>")).toBeVisible();
    expect(document.querySelector("script")).toBeNull();
  });

  it("uses the standard notice when no custom message is saved", () => {
    render(<UnderUpdatePage />);
    expect(screen.getByText(/We.re updating the planner/)).toBeVisible();
  });
});
