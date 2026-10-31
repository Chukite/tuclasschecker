import { beforeEach, describe, expect, it, vi } from "vitest";

const appwrite = vi.hoisted(() => {
  class AppwriteServerError extends Error {
    status: number;
    constructor(status: number) {
      super("Appwrite request failed");
      this.status = status;
    }
  }
  return { AppwriteServerError, fetch: vi.fn() };
});
const cache = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: cache.revalidateTag }));
vi.mock("./appwrite-server", () => ({
  AppwriteServerError: appwrite.AppwriteServerError,
  appwriteQuery: (method: string, attribute?: string, values: unknown[] = []) => JSON.stringify({ method, attribute, values }),
  appwriteServerFetch: appwrite.fetch,
  getAppwriteServerConfig: () => ({ databaseId: "db", notificationsTableId: "site_notifications", donorShoutoutsTableId: "donor_shoutouts", siteSettingsTableId: "site_settings" }),
  tableRowsPath: (tableId: string, rowId?: string) => `/tables/${tableId}/rows${rowId ? `/${rowId}` : ""}`,
}));

import { getPublicMaintenanceMode, listPublicDonorShoutouts, listPublicNotifications, reorderDonorShoutouts, updateMaintenanceMode } from "./content-store";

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
  beforeEach(() => {
    appwrite.fetch.mockReset();
    cache.revalidateTag.mockReset();
    delete process.env.PUBLIC_CONTENT_CACHE_TTL_SECONDS;
  });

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
    const [path, init] = appwrite.fetch.mock.calls[0];
    const queries = new URL(String(path), "https://local.test").searchParams.getAll("queries[]").map((query) => JSON.parse(query));
    expect(queries).toContainEqual(expect.objectContaining({ method: "select" }));
    expect(init).toMatchObject({ cache: "force-cache", next: { revalidate: 60, tags: ["public-notifications"] } });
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
        return rows.find((row) => row.$id === id);
      }
      return { rows };
    });
    const result = await reorderDonorShoutouts(["second", "first"], "admin-id");
    expect(result.map((item) => item.id)).toEqual(["second", "first"]);
    const patches = appwrite.fetch.mock.calls.filter(([, init]) => init?.method === "PATCH");
    expect(patches).toHaveLength(2);
    expect(patches[0][1].body.data.updated_by).toBe("admin-id");
    expect(appwrite.fetch).toHaveBeenCalledTimes(3);
    expect(cache.revalidateTag).toHaveBeenCalledWith("public-donor-shoutouts", { expire: 0 });
  });

  it("reads only the public update-mode state through the shared cache", async () => {
    appwrite.fetch.mockResolvedValue({
      $id: "maintenance",
      $createdAt: "2026-09-02T00:00:00.000Z",
      $updatedAt: "2026-09-02T01:00:00.000Z",
      enabled: true,
      message: "Please return at 18:00.",
      created_by: "private-admin-id",
      updated_by: "private-admin-id",
    });

    const result = await getPublicMaintenanceMode();

    expect(result).toEqual({ enabled: true, message: "Please return at 18:00.", updatedAt: "2026-09-02T01:00:00.000Z" });
    expect(result).not.toHaveProperty("updatedBy");
    expect(appwrite.fetch).toHaveBeenCalledWith(
      "/tables/site_settings/rows/maintenance",
      { cache: "force-cache", next: { revalidate: 60, tags: ["public-maintenance-mode-v1"] } },
    );
  });

  it("initializes the singleton setting and expires the public cache", async () => {
    appwrite.fetch
      .mockRejectedValueOnce(new appwrite.AppwriteServerError(404))
      .mockResolvedValueOnce({
        $id: "maintenance",
        $createdAt: "2026-09-02T00:00:00.000Z",
        $updatedAt: "2026-09-02T00:00:00.000Z",
        enabled: true,
        created_by: "admin-id",
        updated_by: "admin-id",
      });

    const result = await updateMaintenanceMode({ enabled: true }, "admin-id");

    expect(result).toMatchObject({ enabled: true, updatedBy: "admin-id" });
    expect(appwrite.fetch).toHaveBeenNthCalledWith(1, "/tables/site_settings/rows/maintenance", expect.objectContaining({ method: "PATCH" }));
    expect(appwrite.fetch).toHaveBeenNthCalledWith(2, "/tables/site_settings/rows", expect.objectContaining({
      method: "POST",
      body: expect.objectContaining({ rowId: "maintenance", permissions: [] }),
    }));
    expect(cache.revalidateTag).toHaveBeenCalledWith("public-maintenance-mode-v1", { expire: 0 });
  });

  it("saves and clears the update message without changing the switch", async () => {
    appwrite.fetch.mockResolvedValue({
      $id: "maintenance",
      $createdAt: "2026-09-02T00:00:00.000Z",
      $updatedAt: "2026-09-02T01:00:00.000Z",
      enabled: false,
      message: null,
      updated_by: "admin-id",
    });

    await updateMaintenanceMode({ enabled: false, message: "" }, "admin-id");

    expect(appwrite.fetch).toHaveBeenCalledWith(
      "/tables/site_settings/rows/maintenance",
      expect.objectContaining({ method: "PATCH", body: { data: { enabled: false, message: null, updated_by: "admin-id" } } }),
    );
    expect(cache.revalidateTag).toHaveBeenCalledWith("public-maintenance-mode-v1", { expire: 0 });
  });

  it("does not write rows whose order is already current", async () => {
    appwrite.fetch.mockResolvedValue({ rows: [donor("first", 0), donor("second", 1)] });

    const result = await reorderDonorShoutouts(["first", "second"], "admin-id");

    expect(result.map((item) => item.id)).toEqual(["first", "second"]);
    expect(appwrite.fetch).toHaveBeenCalledTimes(1);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
  });
});
