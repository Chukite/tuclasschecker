import "server-only";
import { createHash, randomInt } from "node:crypto";
import { AppwriteServerError, appwriteQuery, appwriteServerFetch, getAppwriteServerConfig, tableRowsPath } from "./appwrite-server";
import { RequestSecurityError } from "./request-security";
import type { JoinResult, RealtimeSyncStatus } from "./realtime-sync-store";

const TTL_MS = 45_000;
const MAX_USERS = 250;
const MAX_DEVICES = 2;
const EPOCH = "1970-01-01T00:00:00.000Z";
type StateRow = { $id: string; payload: string; expires_at: string };
type UserState = { slotId: string; devices: Array<{ id: string; seen: number }> };

function statePath(id?: string) { return tableRowsPath(getAppwriteServerConfig().securityTableId, id); }
function userRowId(userId: string) { return `u_${createHash("sha256").update(userId).digest("hex").slice(0, 32)}`; }
function readState(row: StateRow, now: number): UserState {
  const value = JSON.parse(row.payload || "{}");
  return {
    slotId: typeof value.slotId === "string" ? value.slotId : "",
    devices: Array.isArray(value.devices) ? value.devices.filter((device: { id?: unknown; seen?: unknown }) => (
      typeof device?.id === "string" && device.id.length <= 128 && typeof device.seen === "number" && now - device.seen <= TTL_MS
    )).slice(0, MAX_DEVICES) : [],
  };
}
async function getRow(id: string): Promise<StateRow | null> {
  try { return await appwriteServerFetch<StateRow>(statePath(id)); }
  catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404 && error.type === "row_not_found") return null;
    throw error;
  }
}
async function listSlots(active: boolean, now: number) {
  const query = new URLSearchParams();
  for (const item of [appwriteQuery("equal", "kind", ["realtime-slot"]),
    appwriteQuery(active ? "greaterThan" : "lessThanEqual", "expires_at", [new Date(now).toISOString()]),
    appwriteQuery("limit", undefined, [active ? 1 : MAX_USERS])]) query.append("queries[]", item);
  query.set("total", active ? "true" : "false");
  return appwriteServerFetch<{ total: number; rows: StateRow[] }>(`${statePath()}?${query}`);
}

export async function sharedRealtimeStatus(userId?: string): Promise<RealtimeSyncStatus> {
  const now = Date.now();
  const activeUsers = (await listSlots(true, now)).total;
  let deviceCount = 0;
  if (userId) {
    const row = await getRow(userRowId(userId));
    if (row) {
      const state = readState(row, now);
      const slot = state.slotId ? await getRow(state.slotId) : null;
      if (slot && Date.parse(slot.expires_at) > now && JSON.parse(slot.payload).userId === userId) deviceCount = state.devices.length;
    }
  }
  return { activeUsers, maxUsers: MAX_USERS, userActive: deviceCount > 0, deviceCount, maxDevices: MAX_DEVICES };
}

/** Read-only administrator snapshot; a reclaimed slot belongs to another user. */
export async function inspectSharedRealtimeUser(userId: string) {
  const now = Date.now();
  const row = await getRow(userRowId(userId));
  if (!row) return { source: "appwrite", userActive: false, userState: null, slot: null, activeDevices: [] };
  const payload = JSON.parse(row.payload || "{}");
  const state = readState(row, now);
  const slot = state.slotId ? await getRow(state.slotId) : null;
  const slotPayload = slot ? JSON.parse(slot.payload || "{}") : null;
  const ownedSlot = slot && slotPayload?.userId === userId ? { ...slot, payload: slotPayload } : null;
  return {
    source: "appwrite", userActive: Boolean(ownedSlot && Date.parse(ownedSlot.expires_at) > now && state.devices.length),
    userState: { ...row, payload }, slot: ownedSlot,
    activeDevices: ownedSlot && Date.parse(ownedSlot.expires_at) > now
      ? state.devices.map((device) => ({ deviceId: device.id, lastSeen: new Date(device.seen).toISOString(), expiresAt: new Date(device.seen + TTL_MS).toISOString() })) : [],
  };
}

export async function sharedRealtimeLeaseActive(userId: string, deviceId: string) {
  const row = await getRow(userRowId(userId));
  if (!row) return false;
  const now = Date.now();
  const state = readState(row, now);
  if (!state.slotId || !state.devices.some((device) => device.id === deviceId)) return false;
  const slot = await getRow(state.slotId);
  return Boolean(slot && Date.parse(slot.expires_at) > now && JSON.parse(slot.payload).userId === userId);
}

/** Stage a revision before reading the payload so commits detect competing instances. */
async function stageRow(id: string, transactionId: string) {
  await appwriteServerFetch(`${statePath(id)}/revision/increment`, {
    method: "PATCH", body: { value: 1, transactionId },
  });
  // Staged writes return a placeholder, not the saved row. Read the transaction view.
  return appwriteServerFetch<StateRow>(`${statePath(id)}?${new URLSearchParams({ transactionId })}`);
}

export async function mutateSharedRealtime(userId: string, deviceId: string, action: "join" | "heartbeat" | "leave"): Promise<JoinResult> {
  const id = userRowId(userId);
  if (!await getRow(id)) {
    try {
      await appwriteServerFetch(statePath(), { method: "POST", body: { rowId: id, permissions: [], data: {
        kind: "realtime-user", payload: "{}", revision: 0, count: 0, expires_at: EPOCH,
      } } });
    } catch (error) { if (!(error instanceof AppwriteServerError) || error.status !== 409) throw error; }
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    // Appwrite requires at least 60 seconds, independently of the device lease TTL.
    const transaction = await appwriteServerFetch<{ $id: string }>("/tablesdb/transactions", { method: "POST", body: { ttl: 60 } });
    const transactionId = transaction.$id;
    let committed = false;
    try {
      const now = Date.now();
      const state = readState(await stageRow(id, transactionId), now);
      if (action === "leave") state.devices = state.devices.filter((device) => device.id !== deviceId);
      else {
        const device = state.devices.find((device) => device.id === deviceId);
        if (!device && state.devices.length >= MAX_DEVICES) return { ok: false, error: "device-limit", ...await sharedRealtimeStatus(userId) };
        if (device) device.seen = now;
        else state.devices.push({ id: deviceId, seen: now });
      }
      let slot: StateRow | null = state.slotId ? await stageRow(state.slotId, transactionId) : null;
      if (slot && JSON.parse(slot.payload || "{}").userId !== userId) slot = null;
      if (!slot && state.devices.length > 0) {
        const available = (await listSlots(false, now)).rows;
        if (!available.length) return { ok: false, error: "capacity-full", ...await sharedRealtimeStatus(userId) };
        slot = await stageRow(available[randomInt(available.length)].$id, transactionId);
        if (Date.parse(slot.expires_at) > now) throw new AppwriteServerError(409);
      }
      const expiresAt = state.devices.length ? new Date(now + TTL_MS).toISOString() : EPOCH;
      if (slot) await appwriteServerFetch(statePath(slot.$id), { method: "PATCH", body: {
        transactionId, permissions: [], data: { payload: JSON.stringify({ userId: state.devices.length ? userId : "" }), expires_at: expiresAt },
      } });
      await appwriteServerFetch(statePath(id), { method: "PATCH", body: { transactionId, permissions: [], data: {
        payload: JSON.stringify({ slotId: state.devices.length ? slot?.$id || "" : "", devices: state.devices }), expires_at: expiresAt,
      } } });
      await appwriteServerFetch(`/tablesdb/transactions/${encodeURIComponent(transactionId)}`, { method: "PATCH", body: { commit: true } });
      committed = true;
      return { ok: true, ...await sharedRealtimeStatus(userId) };
    } catch (error) {
      if (!(error instanceof AppwriteServerError) || error.status !== 409 || attempt === 3) throw new RequestSecurityError(503);
    } finally {
      if (!committed) await appwriteServerFetch(`/tablesdb/transactions/${encodeURIComponent(transactionId)}`, {
        method: "PATCH", body: { rollback: true },
      }).catch(() => undefined);
    }
  }
  throw new RequestSecurityError(503);
}
