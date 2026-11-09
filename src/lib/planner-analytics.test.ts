import { describe, expect, it } from "vitest";
import { buildPlannerAnalytics, type AnalyticsScheduleRow } from "./planner-analytics";

const now = Date.parse("2026-11-09T12:00:00Z");
const course = (code: unknown, extra = {}) => ({ id: String(code), code, nameEn: `Course ${code}`, planYear: 1, planTerm: 1, ...extra });
const row = (id: string, value: unknown, extra = {}): AnalyticsScheduleRow => ({ $id: id, schedule: JSON.stringify(value), $updatedAt: "2026-11-08T18:00:00Z", ...extra });

describe("planner analytics aggregation", () => {
  it("counts students once per normalized course, retains term selections, and excludes exemptions", () => {
    const data = buildPlannerAnalytics({
      now, accounts: [],
      schedules: [
        row("one", [course("TU 100"), course("TU100", { section: "020001" }), course("tu-100", { planYear: 2 }), course("CS101")]),
        row("two", { courses: [course("TU100"), course("EX100", { exempted: true })], exemptedCourses: [course("EX200")] }),
        row("empty", []),
      ],
    });
    expect(data.courses).toEqual([
      { id: "TU100", label: "TU100", detail: "Course tu-100", count: 2 },
      { id: "CS101", label: "CS101", detail: "Course CS101", count: 1 },
    ]);
    expect(data.summary).toMatchObject({ nonemptyPlans: 2, uniqueCourses: 2, courseSelections: 4, averageCourses: 1.3 });
    expect(data.terms.find((item) => item.id === "1:1")?.count).toBe(2);
    expect(data.terms.find((item) => item.id === "2:1")?.count).toBe(1);
  });

  it("uses saved academic selections, includes missing and unrecognized choices, and exposes no account data", () => {
    const data = buildPlannerAnalytics({
      now, schedules: [],
      accounts: [
        { $id: "private-user-one", prefs: { facultyId: "science", campusId: 2, currentPlanYear: 2, password: "never-cache-this" } },
        { $id: "private-user-two", prefs: { facultyId: "science", campusId: "2" } },
        { $id: "private-user-three", prefs: { facultyId: "unknown-faculty", majorId: "unknown-major" } },
        { $id: "private-user-four" },
      ],
    });
    expect(data.faculties[0]).toMatchObject({ id: "science", label: "Faculty of Science and Technology", count: 2 });
    expect(data.faculties.find((item) => item.id === "__missing")?.count).toBe(1);
    expect(data.faculties.find((item) => item.id === "unknown-faculty")?.label).toContain("Unrecognized selection");
    expect(data.campuses.find((item) => item.id === "2")).toMatchObject({ label: "Rangsit Campus", count: 2 });
    expect(data.summary.profilesWithFaculty).toBe(2);
    expect(data.scope).toMatchObject({ accounts: 4 });
    expect(JSON.stringify(data)).not.toMatch(/private-user|password|never-cache-this/);
  });

  it("reports malformed plans separately and uses Bangkok dates for the latest-save chart", () => {
    const data = buildPlannerAnalytics({
      now, accounts: [],
      schedules: [
        { $id: "broken", schedule: "{invalid" },
        row("bad-envelope", { other: [] }),
        row("valid", [course(null), course("TU100")], { language: "en" }),
        row("old", [], { $updatedAt: "2026-10-01T00:00:00Z", language: "th" }),
        row("future", [], { $updatedAt: "2027-01-01T00:00:00Z" }),
      ],
    });
    expect(data.scope.unreadableSchedules).toBe(2);
    expect(data.summary.averageCourses).toBe(0.3);
    expect(data.latestSaves).toHaveLength(14);
    expect(data.latestSaves.at(-1)).toEqual({ date: "2026-11-09", count: 2 });
    expect(data.latestSaves.reduce((sum, item) => sum + item.count, 0)).toBe(2);
    expect(data.languages.find((item) => item.id === "en")?.count).toBe(1);
    expect(data.nextRefreshAt).toBe("2026-11-10T12:00:00.000Z");
  });

  it("handles an empty installation without NaN or phantom activity", () => {
    const data = buildPlannerAnalytics({ schedules: [], accounts: [], now });
    expect(data.summary.averageCourses).toBe(0);
    expect(data.courses).toEqual([]);
    expect(data.faculties).toEqual([]);
    expect(data.latestSaves.every((item) => item.count === 0)).toBe(true);
  });

  it("handles malformed academic preferences without failing the entire snapshot", () => {
    const data = buildPlannerAnalytics({
      schedules: [], now,
      accounts: [{ $id: "one", prefs: { currentPlanYear: { toString: null, valueOf: null }, campusId: { toString: null } } }, { $id: "two", prefs: { campusId: 99 } }],
    });
    expect(data.scope.accounts).toBe(2);
    expect(data.studyYears).toEqual([{ id: "__missing", label: "Not provided", count: 2 }]);
    expect(data.campuses.find((item) => item.id === "99")?.label).toContain("Unrecognized selection");
  });

  it("includes all plans and accounts beyond the old sampling limits", () => {
    const data = buildPlannerAnalytics({
      now,
      schedules: Array.from({ length: 601 }, (_, index) => row(String(index), [course(index === 600 ? "LATE101" : "TU100")])),
      accounts: Array.from({ length: 1_001 }, (_, index) => ({ $id: String(index), prefs: { facultyId: index === 1_000 ? "engineering" : "science" } })),
    });
    expect(data.scope).toMatchObject({ coverage: "all", schedules: 601, accounts: 1_001 });
    expect(data.courses.find((item) => item.id === "LATE101")?.count).toBe(1);
    expect(data.faculties.find((item) => item.id === "engineering")?.count).toBe(1);
    expect(data.summary.nonemptyPlans).toBe(601);
    expect(data.summary.profilesWithFaculty).toBe(1_001);
  });
});
