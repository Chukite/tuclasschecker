import { beforeEach, describe, expect, it } from "vitest";
import {
  _resetStoreForTesting,
  getRealtimeSyncStatus,
  heartbeatRealtimeSession,
  joinRealtimeSession,
  leaveRealtimeSession,
  MAX_DEVICES_PER_USER,
  MAX_REALTIME_USERS,
} from "./realtime-sync-store";

describe("realtime-sync-store", () => {
  beforeEach(() => {
    _resetStoreForTesting();
  });

  it("starts with 0 active users", () => {
    const status = getRealtimeSyncStatus();
    expect(status.activeUsers).toBe(0);
    expect(status.maxUsers).toBe(MAX_REALTIME_USERS);
    expect(status.userActive).toBe(false);
  });

  it("allows a user to join with up to 2 devices", () => {
    const res1 = joinRealtimeSession("user-1", "device-a");
    expect(res1.ok).toBe(true);
    if (!res1.ok) return;
    expect(res1.activeUsers).toBe(1);
    expect(res1.deviceCount).toBe(1);

    const res2 = joinRealtimeSession("user-1", "device-b");
    expect(res2.ok).toBe(true);
    if (!res2.ok) return;
    expect(res2.activeUsers).toBe(1);
    expect(res2.deviceCount).toBe(2);

    // 3rd device for the same user should be blocked
    const res3 = joinRealtimeSession("user-1", "device-c");
    expect(res3.ok).toBe(false);
    if (res3.ok) return;
    expect(res3.error).toBe("device-limit");
    expect(res3.deviceCount).toBe(MAX_DEVICES_PER_USER);
  });

  it("allows re-joining / refreshing on an existing device", () => {
    joinRealtimeSession("user-1", "device-a");
    joinRealtimeSession("user-1", "device-b");

    // Re-joining on existing device-a should succeed and not count as 3rd device
    const res = joinRealtimeSession("user-1", "device-a");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.deviceCount).toBe(2);
  });

  it("enforces max 250 concurrent users", () => {
    for (let i = 1; i <= MAX_REALTIME_USERS; i++) {
      const res = joinRealtimeSession(`user-${i}`, `device-1`);
      expect(res.ok).toBe(true);
    }

    expect(getRealtimeSyncStatus().activeUsers).toBe(MAX_REALTIME_USERS);

    // 251st user should be blocked
    const res251 = joinRealtimeSession("user-251", "device-1");
    expect(res251.ok).toBe(false);
    if (res251.ok) return;
    expect(res251.error).toBe("capacity-full");
    expect(res251.activeUsers).toBe(MAX_REALTIME_USERS);

    // But an existing user can still connect their second device
    const existingUserSecondDevice = joinRealtimeSession("user-1", "device-2");
    expect(existingUserSecondDevice.ok).toBe(true);
  });

  it("frees capacity when user leaves", () => {
    joinRealtimeSession("user-1", "device-a");
    joinRealtimeSession("user-1", "device-b");
    expect(getRealtimeSyncStatus().activeUsers).toBe(1);

    // Leaving one device keeps user active
    leaveRealtimeSession("user-1", "device-a");
    const status1 = getRealtimeSyncStatus("user-1");
    expect(status1.activeUsers).toBe(1);
    expect(status1.deviceCount).toBe(1);

    // Leaving second device frees the user slot
    leaveRealtimeSession("user-1", "device-b");
    const status2 = getRealtimeSyncStatus("user-1");
    expect(status2.activeUsers).toBe(0);
    expect(status2.userActive).toBe(false);
  });

  it("handles heartbeat refreshing and rejoining", () => {
    const res1 = heartbeatRealtimeSession("user-1", "device-a");
    expect(res1.ok).toBe(true);
    expect(getRealtimeSyncStatus("user-1").activeUsers).toBe(1);
  });
});
