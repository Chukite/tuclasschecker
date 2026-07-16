import { beforeEach, describe, expect, it, vi } from "vitest";

const appwrite = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./appwrite-server", () => ({
  appwriteQuery: (method: string, attribute?: string, values: unknown[] = []) => JSON.stringify({ method, attribute, values }),
  appwriteServerFetch: appwrite.fetch,
  getAppwriteServerConfig: () => ({ databaseId: "db", notificationsTableId: "site_notifications", donorShoutoutsTableId: "donor_shoutouts" }),
  tableRowsPath: (tableId: string, rowId?: string) => `/tables/${tableId}/rows${rowId ? `/${rowId}` : ""}`,
}));

import { listPublicDonorShoutouts, listPublicNotifications, reorderDonorShoutouts } from "./content-store";

const baseNotification = {
  $id: "active",
  $createdAt: "2026-07-15T00:00:00.000Z",
  $updatedAt: "2026-07-15T01:00:00.000Z",
  title_th: "ประกาศ <script>alert(1)</script>",
  title_en: null,
  body_th: "รายละเอียด",
  body_en: null,
  severity: "info",
  placement: "banner",
  is_published: true,
  is_dismissible: true,
  starts_at: null,
  ends_at: null,
  created_by: "private-admin-id",
  updated_by: "private-admin-id",
};

const donor = (id: string, order: number, overrides = {}) => ({
  $id: id,
  $createdAt: "2026-07-15T00:00:00.000Z",
  $updatedAt: "2026-07-15T01:00:00.000Z",
  display_name: `Name ${id}`,
  message: "Thanks <script>alert(1)</script>",
  donation_label: null,
  donated_at: null,
  is_anonymous: false,
  is_published: true,
  display_order: order,
  created_by: "private-admin-id",
  updated_by: "private-admin-id",
  ...overrides,
});

describe("public content filtering", () => {
  beforeEach(() => appwrite.fetch.mockReset());

  it("returns only active published notifications and excludes audit fields", async () => {
    appwrite.fetch.mockResolvedValue({ rows: [
      baseNotification,
      { ...baseNotification, $id: "draft", is_published: false },
      { ...baseNotification, $id: "future", starts_at: "2026-07-20T00:00:00.000Z" },
      { ...baseNotification, $id: "expired", ends_at: "2026-07-15T12:00:00.000Z" },
    ] });
    const result = await listPublicNotifications(new Date("2026-07-16T00:00:00.000Z"));
    expect(result.map((item) => item.id)).toEqual(["active"]);
    expect(result[0]).not.toHaveProperty("createdBy");
    expect(result[0]).not.toHaveProperty("updatedBy");
    expect(result[0].titleTh).toContain("<script>");
  });

  it("hides drafts, sorts supporters, and suppresses anonymous identity and message", async () => {
    appwrite.fetch.mockResolvedValue({ rows: [
      donor("later", 3),
      donor("anonymous", 1, { display_name: "Private identity", message: "identifying text", is_anonymous: true }),
      donor("draft", 0, { is_published: false }),
    ] });
    const result = await listPublicDonorShoutouts();
    expect(result.map((item) => item.id)).toEqual(["anonymous", "later"]);
    expect(result[0].displayName).toBe("Anonymous Supporter");
    expect(result[0].message).toBeUndefined();
    expect(result[0]).not.toHaveProperty("createdBy");
  });

  it("persists a complete keyboard reorder", async () => {
    let rows = [donor("first", 0), donor("second", 1)];
    appwrite.fetch.mockImplementation(async (path: string, init?: { method?: string; body?: { data?: { display_order?: number } } }) => {
      if (init?.method === "PATCH") {
        const id = path.split("/").at(-1);
        rows = rows.map((row) => row.$id === id ? { ...row, display_order: init.body?.data?.display_order ?? row.display_order } : row);
        return {};
      }
      return { rows };
    });
    const result = await reorderDonorShoutouts(["second", "first"], "admin-id");
    expect(result.map((item) => item.id)).toEqual(["second", "first"]);
    const patches = appwrite.fetch.mock.calls.filter(([, init]) => init?.method === "PATCH");
    expect(patches).toHaveLength(2);
    expect(patches[0][1].body.data.updated_by).toBe("admin-id");
  });
});
