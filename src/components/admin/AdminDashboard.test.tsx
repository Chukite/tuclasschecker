import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/appwrite", () => ({
  createAdminJwt: vi.fn(),
  signOut: vi.fn(),
}));

import AdminDashboard from "./AdminDashboard";

describe("admin update-mode control", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      maintenance: {
        enabled: true,
        updatedAt: "2026-09-02T01:00:00.000Z",
        updatedBy: "admin-id",
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("requires confirmation and turns on the protected service switch", async () => {
    render(<AdminDashboard initialMaintenance={{ enabled: false }} />);

    fireEvent.click(screen.getByRole("button", { name: "Turn on update mode" }));

    expect(window.confirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/admin/maintenance", expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ enabled: true }),
    })));
    expect(await screen.findByRole("heading", { name: "Update mode is on" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Preview public page" })).toHaveAttribute("href", "/under-update");
  });
});
