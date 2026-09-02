import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const appwrite = vi.hoisted(() => ({
  createAdminJwt: vi.fn(),
  getCurrentUser: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/appwrite", () => ({
  createAdminJwt: appwrite.createAdminJwt,
  getCurrentUser: appwrite.getCurrentUser,
  MIN_PASSWORD_LENGTH: 8,
  signIn: appwrite.signIn,
  signOut: appwrite.signOut,
}));

import AdminAutoAuth from "./AdminAutoAuth";

describe("admin authentication recovery", () => {
  beforeEach(() => {
    appwrite.createAdminJwt.mockReset();
    appwrite.getCurrentUser.mockReset().mockResolvedValue(null);
    appwrite.signIn.mockReset();
    appwrite.signOut.mockReset();
  });

  it("keeps a dedicated administrator login available without a public planner session", async () => {
    render(<AdminAutoAuth />);

    expect(await screen.findByRole("heading", { name: "Administrator sign in" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Email" })).toBeVisible();
    expect(screen.getByLabelText("Password")).toBeVisible();
    expect(screen.getByRole("button", { name: "Sign in to content desk" })).toBeEnabled();
  });
});
