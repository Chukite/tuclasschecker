import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("./appwrite-server", async () => ({ ...await vi.importActual<typeof import("./appwrite-server")>("./appwrite-server"), appwriteServerFetch: mocks.fetch }));
import { AppwriteServerError } from "./appwrite-server";
import { inspectSharedRealtimeUser, mutateSharedRealtime, sharedRealtimeLeaseActive, sharedRealtimeStatus } from "./realtime-sync-shared-store";

type Row = { $id: string; kind: string; payload: string; expires_at: string; revision: number };
type Transaction = { versions: Map<string, number>; rows: Map<string, Row> };
let rows: Map<string, Row>;
let transactions: Map<string, Transaction>;
let now: number;

beforeEach(() => {
  vi.stubEnv("APPWRITE_ENDPOINT", "https://appwrite.test/v1");
  vi.stubEnv("APPWRITE_PROJECT_ID", "project");
  vi.stubEnv("APPWRITE_API_KEY", "test-key");
  vi.stubEnv("APPWRITE_DATABASE_ID", "database");
  now = Date.parse("2026-10-13T12:00:00Z");
  vi.spyOn(Date, "now").mockImplementation(() => now);
  rows = new Map(Array.from({ length: 3 }, (_, index) => {
    const $id = `rt_slot_${index}`;
    return [$id, { $id, kind: "realtime-slot", payload: JSON.stringify({ userId: "" }), expires_at: "1970-01-01T00:00:00Z", revision: 0 }];
  }));
  transactions = new Map();
  let serial = 0;
  mocks.fetch.mockReset().mockImplementation(async (path: string, init: { method?: string; body?: Record<string, unknown> } = {}) => {
    const url = new URL(path, "https://appwrite.test");
    const method = init.method || "GET";
    const body = init.body || {};
    if (path === "/tablesdb/transactions") {
      if (typeof body.ttl !== "number" || body.ttl < 60 || body.ttl > 3_600) {
        throw new AppwriteServerError(400, undefined, "general_argument_invalid");
      }
      const $id = `tx-${serial++}`; transactions.set($id, { versions: new Map(), rows: new Map() }); return { $id };
    }
    if (path.startsWith("/tablesdb/transactions/")) {
      const id = path.split("/").at(-1)!;
      const transaction = transactions.get(id)!;
      if (body.commit) {
        for (const [key, version] of transaction.versions) if (rows.get(key)?.revision !== version) throw new AppwriteServerError(409);
        for (const [key, row] of transaction.rows) rows.set(key, structuredClone(row));
      }
      transactions.delete(id); return {};
    }
    const id = url.pathname.split("/rows/")[1]?.split("/")[0];
    const transactionId = (body.transactionId || url.searchParams.get("transactionId")) as string | null;
    const transaction = transactionId ? transactions.get(transactionId) : undefined;
    if (!id && method === "POST") {
      const key = body.rowId as string;
      if (rows.has(key)) throw new AppwriteServerError(409);
      const row = { $id: key, ...body.data as Omit<Row, "$id"> }; rows.set(key, row); return row;
    }
    if (!id) {
      const queries = url.searchParams.getAll("queries[]").map((query) => JSON.parse(query));
      const active = queries.some((query) => query.method === "greaterThan");
      const matching = [...rows.values()].filter((row) => row.kind === "realtime-slot" && (active ? Date.parse(row.expires_at) > now : Date.parse(row.expires_at) <= now));
      return { total: matching.length, rows: matching };
    }
    const persisted = rows.get(id);
    if (!persisted) throw new AppwriteServerError(404, undefined, "row_not_found");
    if (path.includes("/revision/increment")) {
      if (!transaction) throw new Error("A transaction is required.");
      if (!transaction.rows.has(id)) {
        transaction.rows.set(id, structuredClone(persisted)); transaction.versions.set(id, persisted.revision);
      }
      transaction.rows.get(id)!.revision++;
      // Match Appwrite's actual staged-write placeholder response.
      return { $id: id, revision: 1 };
    }
    const row = transaction?.rows.get(id) || persisted;
    if (method === "PATCH") {
      if (!transaction?.rows.has(id)) throw new Error("Mutation was not protected by a staged revision.");
      Object.assign(row, body.data); return row;
    }
    return structuredClone(row);
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("shared realtime leases", () => {
  it("enforces the two-device cap under simultaneous joins", async () => {
    const results = await Promise.all(["device-a", "device-b", "device-c"].map((id) => mutateSharedRealtime("user-a", id, "join")));
    expect(results.filter((result) => result.ok)).toHaveLength(2);
    expect(results.filter((result) => !result.ok)).toEqual([expect.objectContaining({ error: "device-limit" })]);
    expect(await sharedRealtimeStatus("user-a")).toMatchObject({ activeUsers: 1, deviceCount: 2 });
    expect(transactions.size).toBe(0);
  });
  it("cannot allocate more users than the fixed slot pool", async () => {
    for (const user of ["a", "b", "c"]) expect((await mutateSharedRealtime(user, "device", "join")).ok).toBe(true);
    expect(await mutateSharedRealtime("d", "device", "join")).toMatchObject({ ok: false, error: "capacity-full" });
    expect((await sharedRealtimeStatus()).activeUsers).toBe(3);
  });
  it("expires leases and prevents an old device from reading a reclaimed slot", async () => {
    await mutateSharedRealtime("old-user", "old-device", "join");
    expect(await sharedRealtimeLeaseActive("old-user", "old-device")).toBe(true);
    now += 46_000;
    expect(await sharedRealtimeLeaseActive("old-user", "old-device")).toBe(false);
    for (const user of ["new-a", "new-b", "new-c"]) await mutateSharedRealtime(user, "device", "join");
    const inspection = await inspectSharedRealtimeUser("old-user");
    expect(inspection.userState?.payload.devices).toEqual([{ id: "old-device", seen: now - 46_000 }]);
    expect(inspection.slot).toBeNull();
    expect(inspection.activeDevices).toEqual([]);
    expect(await sharedRealtimeLeaseActive("old-user", "old-device")).toBe(false);
    expect(await mutateSharedRealtime("old-user", "old-device", "heartbeat")).toMatchObject({ ok: false, error: "capacity-full" });
  });
  it("inspects saved sync device details without modifying leases", async () => {
    await mutateSharedRealtime("user-a", "device-a", "join");
    const before = structuredClone([...rows.entries()]);
    expect(await inspectSharedRealtimeUser("user-a")).toMatchObject({
      source: "appwrite", userActive: true,
      userState: { payload: { devices: [{ id: "device-a", seen: now }] } },
      activeDevices: [{ deviceId: "device-a", lastSeen: new Date(now).toISOString() }],
    });
    expect([...rows.entries()]).toEqual(before);
  });
  it("releases the user slot only after the final device leaves", async () => {
    await mutateSharedRealtime("a", "device-a", "join");
    await mutateSharedRealtime("a", "device-b", "join");
    await mutateSharedRealtime("a", "device-a", "leave");
    expect(await sharedRealtimeStatus("a")).toMatchObject({ activeUsers: 1, deviceCount: 1 });
    await mutateSharedRealtime("a", "device-b", "leave");
    expect(await sharedRealtimeStatus("a")).toMatchObject({ activeUsers: 0, deviceCount: 0 });
  });
});
