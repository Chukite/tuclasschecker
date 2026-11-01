import "server-only";
import { inspectSharedRealtimeUser, mutateSharedRealtime, sharedRealtimeLeaseActive, sharedRealtimeStatus } from "./realtime-sync-shared-store";

export const MAX_REALTIME_USERS = 250;
export const MAX_DEVICES_PER_USER = 2;
export const SESSION_TTL_MS = 45_000;

type DeviceSession = {
  deviceId: string;
  lastSeen: number;
};

type UserRealtimeSession = {
  userId: string;
  devices: Map<string, DeviceSession>;
};

// Global in-memory registry for realtime sync presence.
const activeUsers = new Map<string, UserRealtimeSession>();

function pruneExpiredSessions(now = Date.now()) {
  for (const [userId, userSession] of activeUsers.entries()) {
    for (const [deviceId, device] of userSession.devices.entries()) {
      if (now - device.lastSeen > SESSION_TTL_MS) {
        userSession.devices.delete(deviceId);
      }
    }
    if (userSession.devices.size === 0) {
      activeUsers.delete(userId);
    }
  }
}

export type RealtimeSyncStatus = {
  activeUsers: number;
  maxUsers: number;
  userActive: boolean;
  deviceCount: number;
  maxDevices: number;
};

export type JoinResult =
  | {
      ok: true;
      activeUsers: number;
      maxUsers: number;
      deviceCount: number;
      maxDevices: number;
    }
  | {
      ok: false;
      error: "capacity-full" | "device-limit";
      activeUsers: number;
      maxUsers: number;
      deviceCount: number;
      maxDevices: number;
    };

export function getRealtimeSyncStatus(userId?: string): RealtimeSyncStatus {
  pruneExpiredSessions();
  const userSession = userId ? activeUsers.get(userId) : undefined;
  return {
    activeUsers: activeUsers.size,
    maxUsers: MAX_REALTIME_USERS,
    userActive: Boolean(userSession && userSession.devices.size > 0),
    deviceCount: userSession ? userSession.devices.size : 0,
    maxDevices: MAX_DEVICES_PER_USER,
  };
}

export function joinRealtimeSession(userId: string, deviceId: string): JoinResult {
  const now = Date.now();
  pruneExpiredSessions(now);

  let userSession = activeUsers.get(userId);

  // If the user does not have an active session yet, verify system capacity limit (250).
  if (!userSession) {
    if (activeUsers.size >= MAX_REALTIME_USERS) {
      return {
        ok: false,
        error: "capacity-full",
        activeUsers: activeUsers.size,
        maxUsers: MAX_REALTIME_USERS,
        deviceCount: 0,
        maxDevices: MAX_DEVICES_PER_USER,
      };
    }
    userSession = {
      userId,
      devices: new Map(),
    };
    activeUsers.set(userId, userSession);
  }

  // Verify per-user device limit (max 2 devices).
  const isExistingDevice = userSession.devices.has(deviceId);
  if (!isExistingDevice && userSession.devices.size >= MAX_DEVICES_PER_USER) {
    return {
      ok: false,
      error: "device-limit",
      activeUsers: activeUsers.size,
      maxUsers: MAX_REALTIME_USERS,
      deviceCount: userSession.devices.size,
      maxDevices: MAX_DEVICES_PER_USER,
    };
  }

  // Register or refresh this device
  userSession.devices.set(deviceId, {
    deviceId,
    lastSeen: now,
  });

  return {
    ok: true,
    activeUsers: activeUsers.size,
    maxUsers: MAX_REALTIME_USERS,
    deviceCount: userSession.devices.size,
    maxDevices: MAX_DEVICES_PER_USER,
  };
}

export function heartbeatRealtimeSession(userId: string, deviceId: string): JoinResult {
  const now = Date.now();
  pruneExpiredSessions(now);

  const userSession = activeUsers.get(userId);
  if (!userSession || !userSession.devices.has(deviceId)) {
    // If expired or not yet joined, attempt to re-join
    return joinRealtimeSession(userId, deviceId);
  }

  userSession.devices.set(deviceId, {
    deviceId,
    lastSeen: now,
  });

  return {
    ok: true,
    activeUsers: activeUsers.size,
    maxUsers: MAX_REALTIME_USERS,
    deviceCount: userSession.devices.size,
    maxDevices: MAX_DEVICES_PER_USER,
  };
}

export function leaveRealtimeSession(userId: string, deviceId: string): RealtimeSyncStatus {
  const now = Date.now();
  pruneExpiredSessions(now);

  const userSession = activeUsers.get(userId);
  if (userSession) {
    userSession.devices.delete(deviceId);
    if (userSession.devices.size === 0) {
      activeUsers.delete(userId);
    }
  }

  return getRealtimeSyncStatus(userId);
}

/**
 * Exposed exclusively for testing to ensure isolated test runs.
 */
export function _resetStoreForTesting() {
  if (process.env.NODE_ENV === "test") activeUsers.clear();
}

export async function realtimeStatus(userId?: string) {
  return process.env.NODE_ENV === "production" ? sharedRealtimeStatus(userId) : getRealtimeSyncStatus(userId);
}

export async function inspectRealtimeUser(userId: string) {
  if (process.env.NODE_ENV === "production") return inspectSharedRealtimeUser(userId);
  pruneExpiredSessions();
  const devices = [...(activeUsers.get(userId)?.devices.values() ?? [])];
  return {
    source: "local-server", userActive: devices.length > 0,
    activeDevices: devices.map((device) => ({ deviceId: device.deviceId, lastSeen: new Date(device.lastSeen).toISOString(), expiresAt: new Date(device.lastSeen + SESSION_TTL_MS).toISOString() })),
  };
}

export async function mutateRealtime(userId: string, deviceId: string, action: "join" | "heartbeat" | "leave") {
  if (process.env.NODE_ENV === "production") return mutateSharedRealtime(userId, deviceId, action);
  if (action === "leave") return { ok: true as const, ...leaveRealtimeSession(userId, deviceId) };
  return action === "join" ? joinRealtimeSession(userId, deviceId) : heartbeatRealtimeSession(userId, deviceId);
}

export async function realtimeLeaseActive(userId: string, deviceId: string) {
  if (process.env.NODE_ENV === "production") return sharedRealtimeLeaseActive(userId, deviceId);
  pruneExpiredSessions();
  return activeUsers.get(userId)?.devices.has(deviceId) === true;
}
