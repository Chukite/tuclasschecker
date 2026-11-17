import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser, CloudSchedule } from "@/lib/appwrite";
import type { PlannedCourse } from "@/lib/types";

vi.mock("@/components/navbar-icon.png", () => ({ default: { src: "/navbar-icon.png", width: 192, height: 192 } }));

const fixtures = vi.hoisted(() => {
  const course = (code: string, id: string): PlannedCourse => ({
    id,
    academicYear: 2569,
    semester: 1,
    code,
    nameTh: code,
    nameEn: code,
    section: "910001",
    credits: "3",
    studyTime: "MON 09:30-12:30 SC101",
    testTime: "",
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 0,
    available: 30,
    note: "",
    planYear: 1,
    planTerm: 1,
  });

  return {
    courseA: course("ACC101", "account-a-course"),
    courseB: course("ACC202", "account-b-course"),
    userA: {
      $id: "account-a",
      email: "a@example.com",
      prefs: { realtimeScheduleSync: true },
    } as unknown as AuthUser,
  };
});

let realtimeCallback: ((cloud: CloudSchedule) => void) | null = null;
const unsubscribeFn = vi.fn();

const appwrite = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  loadCloudSchedule: vi.fn(),
  saveCloudSchedule: vi.fn(),
  readCampusPreference: vi.fn(() => null),
  readTimetableStyle: vi.fn(() => "classic"),
  readLiquidGlassPreference: vi.fn(() => false),
  readRealtimeSyncPreference: vi.fn((user: AuthUser | null) => user?.prefs?.realtimeScheduleSync === true),
  createUserJwt: vi.fn(async () => ({ jwt: "test-jwt-token" })),
  subscribeScheduleRealtime: vi.fn((userId: string, callback: (cloud: CloudSchedule) => void) => {
    realtimeCallback = callback;
    return unsubscribeFn;
  }),
}));

vi.mock("@/lib/appwrite", () => ({
  getCurrentUser: appwrite.getCurrentUser,
  loadCloudSchedule: appwrite.loadCloudSchedule,
  saveCloudSchedule: appwrite.saveCloudSchedule,
  readCampusPreference: appwrite.readCampusPreference,
  readTimetableStyle: appwrite.readTimetableStyle,
  readLiquidGlassPreference: appwrite.readLiquidGlassPreference,
  readRealtimeSyncPreference: appwrite.readRealtimeSyncPreference,
  createUserJwt: appwrite.createUserJwt,
  subscribeScheduleRealtime: appwrite.subscribeScheduleRealtime,
  DEFAULT_TIMETABLE_STYLE: "classic",
}));

vi.mock("@/components/AuthMenu", () => ({
  default: ({
    user,
    realtimeSync,
    onRealtimeSyncChange,
  }: {
    user: AuthUser | null;
    realtimeSync?: boolean;
    onRealtimeSyncChange?: (e: boolean) => void;
  }) => (
    <div>
      <button data-testid="toggle-realtime-btn" onClick={() => onRealtimeSyncChange?.(!realtimeSync)}>
        Toggle realtime: {realtimeSync ? "ON" : "OFF"}
      </button>
      {user && <span data-testid="auth-user">User: {user.email}</span>}
    </div>
  ),
}));

import Planner from "./Planner";

describe("Planner realtime schedule sync", () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    realtimeCallback = null;
    unsubscribeFn.mockReset();
    appwrite.subscribeScheduleRealtime.mockClear();
    originalFetch = global.fetch;

    global.fetch = vi.fn().mockImplementation((url) => {
      if (typeof url === "string" && url.includes("/api/realtime-sync/session")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              ok: true,
              activeUsers: 1,
              maxUsers: 250,
              userActive: true,
              deviceCount: 1,
              maxDevices: 2,
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      });
    });

    appwrite.getCurrentUser.mockResolvedValue(fixtures.userA);
    appwrite.loadCloudSchedule.mockResolvedValue({
      courses: [fixtures.courseA],
      activePlanYear: 1,
      activePlanTerm: 1,
      language: "th",
      updatedAt: 1000,
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("never joins or polls while the feature is switched off, even with the saved preference on", async () => {
    render(<Planner />);

    await waitFor(() => {
      expect(screen.getByTestId("auth-user")).toHaveTextContent("User: a@example.com");
    });
    await waitFor(() => expect(appwrite.loadCloudSchedule).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(appwrite.subscribeScheduleRealtime).not.toHaveBeenCalled();
    expect(vi.mocked(global.fetch).mock.calls.some(([url]) => String(url).includes("/api/realtime-sync/session"))).toBe(false);
  });

  it("joins session and subscribes to Appwrite Realtime when user is authenticated with realtimeSync enabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    render(<Planner />);

    await waitFor(() => {
      expect(screen.getByTestId("auth-user")).toHaveTextContent("User: a@example.com");
    });

    await waitFor(() => {
      expect(appwrite.createUserJwt).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(appwrite.subscribeScheduleRealtime).toHaveBeenCalledWith(
        "account-a",
        expect.any(Function),
        expect.any(String),
      );
    });

    expect(realtimeCallback).not.toBeNull();
  });

  it("updates schedule and displays toast when a realtime row update is received", async () => {
    vi.stubEnv("NEXT_PUBLIC_REALTIME_SYNC_ENABLED", "true");
    render(<Planner />);

    await waitFor(() => {
      expect(realtimeCallback).not.toBeNull();
    });

    // Simulate incoming realtime schedule change from Device 2
    await act(async () => {
      realtimeCallback?.({
        courses: [fixtures.courseA, fixtures.courseB],
        activePlanYear: 1,
        activePlanTerm: 1,
        language: "th",
        updatedAt: 2000,
      });
    });

    // Verify toast notification appears
    expect(await screen.findByText(/ตารางอัปเดตแบบเรียลไทม์แล้ว/)).toBeInTheDocument();

    // Verify courseB is in the timetable view
    expect(screen.getAllByText("ACC202").length).toBeGreaterThan(0);
  });
});
