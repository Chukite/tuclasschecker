import { describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ list: vi.fn(), donors: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content-store", () => ({ listPublicNotifications: store.list, listPublicDonorShoutouts: store.donors }));

import { GET } from "./route";

describe("public notification API resilience", () => {
  it("returns a cacheable empty result when Appwrite is unavailable", async () => {
    store.list.mockRejectedValueOnce(new Error("database unavailable"));
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ notifications: [], shoutouts: [] });
    expect(response.headers.get("Cache-Control")).toContain("stale-while-revalidate");
  });
});
