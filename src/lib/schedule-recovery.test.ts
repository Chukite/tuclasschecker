import { beforeEach, describe, expect, it } from "vitest";
import { localScheduleRecoveryKey, preserveLocalSchedule } from "./schedule-recovery";

beforeEach(() => localStorage.clear());

describe("local schedule recovery copies", () => {
  it("preserves a non-empty account copy before it is cleared", () => {
    const saved = JSON.stringify([{ id: "saved-course" }]);
    localStorage.setItem("tu-class-check:schedule:user:account-a", saved);
    localStorage.setItem("tu-class-check:plan-year:user:account-a", "2");
    preserveLocalSchedule("account-a", "[]");
    expect(JSON.parse(localStorage.getItem(localScheduleRecoveryKey("account-a"))!)).toMatchObject({
      ownerId: "account-a", schedule: saved, activePlanYear: "2",
    });
    expect(localStorage.getItem("tu-class-check:schedule:user:account-a")).toBe(saved);
    preserveLocalSchedule("account-b", "[]");
    expect(localStorage.getItem(localScheduleRecoveryKey("account-b"))).toBeNull();
  });

  it("does not replace a recovery copy with an empty value", () => {
    localStorage.setItem(localScheduleRecoveryKey("account-a"), "old-backup");
    localStorage.setItem("tu-class-check:schedule:user:account-a", "[]");
    preserveLocalSchedule("account-a", "[]");
    expect(localStorage.getItem(localScheduleRecoveryKey("account-a"))).toBe("old-backup");
  });

  it("preserves newer object-based schedules byte for byte", () => {
    const saved = JSON.stringify({ courses: [{ id: "planned" }], exemptedCourses: [{ id: "exempted" }] });
    localStorage.setItem("tu-class-check:schedule:user:account-a", saved);
    preserveLocalSchedule("account-a", "[]");
    expect(JSON.parse(localStorage.getItem(localScheduleRecoveryKey("account-a"))!).schedule).toBe(saved);
  });

  it("does not create a recovery copy for unchanged content", () => {
    const saved = JSON.stringify([{ id: "saved-course" }]);
    localStorage.setItem("tu-class-check:schedule:guest", saved);
    preserveLocalSchedule(undefined, saved);
    expect(localStorage.getItem(localScheduleRecoveryKey())).toBeNull();
  });
});

