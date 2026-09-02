import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getMaintenance: vi.fn(), redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content-store", () => ({ getPublicMaintenanceMode: mocks.getMaintenance }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/components/Planner", () => ({ default: () => <div>Planner</div> }));

import Home from "./page";

describe("planner update-mode gate", () => {
  beforeEach(() => {
    mocks.getMaintenance.mockReset();
    mocks.redirect.mockReset();
  });

  it("renders the planner while the service is available", async () => {
    mocks.getMaintenance.mockResolvedValueOnce({ enabled: false });
    const result = await Home();
    expect(result).toBeTruthy();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("sends visitors to the under-update page while enabled", async () => {
    mocks.getMaintenance.mockResolvedValueOnce({ enabled: true });
    await Home();
    expect(mocks.redirect).toHaveBeenCalledWith("/under-update");
  });
});
