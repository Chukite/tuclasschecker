import { beforeEach, describe, expect, it } from "vitest";
import { _resetStoreForTesting } from "@/lib/realtime-sync-store";
import { GET, POST } from "./route";

describe("/api/realtime-sync/session route", () => {
  beforeEach(() => {
    _resetStoreForTesting();
  });

  it("GET returns status for unauthenticated caller", async () => {
    const req = new Request("http://localhost/api/realtime-sync/session");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.activeUsers).toBe(0);
    expect(data.maxUsers).toBe(250);
    expect(data.userActive).toBe(false);
  });

  it("POST rejects unauthenticated caller", async () => {
    const req = new Request("http://localhost/api/realtime-sync/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", deviceId: "dev-1" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("POST allows authenticated user to join and leave", async () => {
    const joinReq = new Request("http://localhost/api/realtime-sync/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Test-User-Id": "user-abc",
      },
      body: JSON.stringify({ action: "join", deviceId: "dev-1" }),
    });
    const joinRes = await POST(joinReq);
    expect(joinRes.status).toBe(200);
    const joinData = await joinRes.json();
    expect(joinData.ok).toBe(true);
    expect(joinData.activeUsers).toBe(1);
    expect(joinData.deviceCount).toBe(1);

    // Heartbeat
    const hbReq = new Request("http://localhost/api/realtime-sync/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Test-User-Id": "user-abc",
      },
      body: JSON.stringify({ action: "heartbeat", deviceId: "dev-1" }),
    });
    const hbRes = await POST(hbReq);
    expect(hbRes.status).toBe(200);

    // Leave
    const leaveReq = new Request("http://localhost/api/realtime-sync/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Test-User-Id": "user-abc",
      },
      body: JSON.stringify({ action: "leave", deviceId: "dev-1" }),
    });
    const leaveRes = await POST(leaveReq);
    expect(leaveRes.status).toBe(200);
    const leaveData = await leaveRes.json();
    expect(leaveData.activeUsers).toBe(0);
  });

  it("POST rejects 3rd device for the same user", async () => {
    for (const dev of ["dev-1", "dev-2"]) {
      const req = new Request("http://localhost/api/realtime-sync/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Test-User-Id": "user-abc",
        },
        body: JSON.stringify({ action: "join", deviceId: dev }),
      });
      const res = await POST(req);
      expect(res.status).toBe(200);
    }

    const thirdReq = new Request("http://localhost/api/realtime-sync/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Test-User-Id": "user-abc",
      },
      body: JSON.stringify({ action: "join", deviceId: "dev-3" }),
    });
    const thirdRes = await POST(thirdReq);
    expect(thirdRes.status).toBe(409);
    const data = await thirdRes.json();
    expect(data.error).toBe("device-limit");
  });
});
