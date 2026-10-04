import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getMaintenance: vi.fn(), redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content-store", () => ({ getPublicMaintenanceMode: mocks.getMaintenance }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/components/UnderUpdatePage", () => ({ default: () => <div>Under update</div> }));

import MaintenancePage from "./page";

describe("under-update page gate", () => {
  beforeEach(() => {
    mocks.getMaintenance.mockReset();
    mocks.redirect.mockReset();
  });

  it("shows the notice only while update mode is enabled", async () => {
    mocks.getMaintenance.mockResolvedValueOnce({ enabled: true, message: "Back at 18:00" });
    const result = await MaintenancePage();
    expect(result).toBeTruthy();
    expect(result.props.message).toBe("Back at 18:00");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("returns visitors to the planner after update mode is turned off", async () => {
    mocks.getMaintenance.mockResolvedValueOnce({ enabled: false });
    await MaintenancePage();
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });
});
