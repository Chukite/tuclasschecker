import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ list: vi.fn(), donors: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content-store", () => ({
  listPublicNotifications: store.list,
  listPublicDonorShoutouts: store.donors,
  publicContentCacheHeaders: () => ({ "Cache-Control": "public, max-age=60" }),
}));

import { GET } from "./route";

describe("public notification API resilience", () => {
  beforeEach(() => {
    store.list.mockReset();
    store.donors.mockReset();
  });

  it("makes successful public content responses cacheable", async () => {
    store.list.mockResolvedValueOnce([{ id: "notice" }]);
    store.donors.mockResolvedValueOnce([{ id: "supporter" }]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("public");
  });

  it("returns a non-cacheable partial result when Appwrite is unavailable", async () => {
    store.list.mockRejectedValueOnce(new Error("database unavailable"));
    store.donors.mockResolvedValueOnce([]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ notifications: [], shoutouts: [] });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });
});
