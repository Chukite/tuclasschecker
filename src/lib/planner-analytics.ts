import "server-only";

import { CAMPUSES, parseCampusId } from "./campus";
import { CURRICULUM_FACULTIES, CURRICULUM_PROGRAMS } from "./curriculum";
import { normalizeCourseCode } from "./course-code";
import { parsePlanYear, restoreCourses } from "./schedule-storage";
import type { PlannerAnalytics, PlannerRanking } from "./planner-analytics-types";

export const PLANNER_ANALYTICS_CACHE_SECONDS = 86_400;

export type AnalyticsScheduleRow = {
  $id: string;
  schedule: string;
  language?: string;
  $updatedAt?: string;
};

export type AnalyticsAccount = {
  $id: string;
  prefs?: Record<string, unknown>;
};

const facultyNames = new Map(CURRICULUM_FACULTIES.map((item) => [item.id, item]));
const programNames = new Map(CURRICULUM_PROGRAMS.map((item) => [item.id, item]));

function text(value: unknown, limit = 160) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function increment(map: Map<string, PlannerRanking>, id: string, label: string, detail?: string) {
  const current = map.get(id);
  if (current) current.count++;
  else map.set(id, { id, label, ...(detail ? { detail } : {}), count: 1 });
}

function ranked(map: Map<string, PlannerRanking>) {
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "en"));
}

function selection(map: Map<string, PlannerRanking>, value: unknown, names: Map<string, { nameEn: string; nameTh: string }>) {
  const id = text(value, 80);
  const name = names.get(id);
  increment(map, id || "__missing", name?.nameEn || (id ? `Unrecognized selection (${id})` : "Not provided"), name?.nameTh);
  return Boolean(name);
}

// Dates follow the university's time zone, independently of the server region.
function bangkokDate(value: number) {
  return new Date(value + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Consume one page at a time so a complete census never retains everyone's
// raw schedule payloads or account preferences in memory at once.
export function createPlannerAnalyticsAccumulator(now = Date.now()) {
  const courses = new Map<string, PlannerRanking>();
  const faculties = new Map<string, PlannerRanking>();
  const programs = new Map<string, PlannerRanking>();
  const campuses = new Map<string, PlannerRanking>();
  const studyYears = new Map<string, PlannerRanking>();
  const terms = new Map<string, PlannerRanking>();
  const languages = new Map<string, PlannerRanking>();
  const latestSaves = new Map(Array.from({ length: 14 }, (_, index) => [bangkokDate(now - (13 - index) * 86_400_000), 0]));
  let unreadableSchedules = 0;
  let nonemptyPlans = 0;
  let courseSelections = 0;
  let profilesWithFaculty = 0;
  const schedules = new Set<string>();
  const accounts = new Set<string>();

  function addSchedules(rows: AnalyticsScheduleRow[]) {
    let added = 0;
    for (const row of rows) {
      if (schedules.has(row.$id)) continue;
      schedules.add(row.$id);
      added++;
      const language = row.language === "en" ? "en" : row.language === "th" ? "th" : "__missing";
      increment(languages, language, language === "en" ? "English" : language === "th" ? "Thai" : "Not provided");
      const updated = Date.parse(row.$updatedAt ?? "");
      if (Number.isFinite(updated) && updated <= now) {
        const date = bangkokDate(updated);
        if (latestSaves.has(date)) latestSaves.set(date, latestSaves.get(date)! + 1);
      }
      try {
        // Use the same legacy/envelope decoder as the planner. Exemptions are
        // deliberately excluded, and bad payloads are reported separately.
        if (typeof row.schedule !== "string" || !row.schedule.trim()) throw new Error("Missing saved plan");
        const restored = restoreCourses(row.schedule);
        const userCourses = new Map<string, { nameEn: string; nameTh: string }>();
        const userTerms = new Set<string>();
        const selections = new Set<string>();
        for (const course of restored) {
          const code = typeof course.code === "string" ? normalizeCourseCode(course.code) : "";
          if (!code || code.length > 24) continue;
          userCourses.set(code, { nameEn: text(course.nameEn), nameTh: text(course.nameTh) });
          userTerms.add(`${course.planYear}:${course.planTerm}`);
          selections.add(`${code}:${course.planYear}:${course.planTerm}`);
        }
        if (userCourses.size) nonemptyPlans++;
        courseSelections += selections.size;
        // A student counts once per course even across sections or study years.
        for (const [code, names] of userCourses) increment(courses, code, code, names.nameEn || names.nameTh);
        for (const term of userTerms) {
          const [year, semester] = term.split(":");
          increment(terms, term, `Year ${year} · ${semester === "3" ? "Summer" : `Term ${semester}`}`);
        }
      } catch { unreadableSchedules++; }
    }
    return added;
  }

  function addAccounts(users: AnalyticsAccount[]) {
    let added = 0;
    for (const user of users) {
      if (accounts.has(user.$id)) continue;
      accounts.add(user.$id);
      added++;
      const prefs = user.prefs && typeof user.prefs === "object" && !Array.isArray(user.prefs) ? user.prefs : {};
      if (selection(faculties, prefs.facultyId, facultyNames)) profilesWithFaculty++;
      selection(programs, prefs.majorId, programNames);
      const campusId = typeof prefs.campusId === "number" ? String(prefs.campusId) : text(prefs.campusId, 80);
      const campus = CAMPUSES.find((item) => item.id === parseCampusId(campusId));
      increment(campuses, campus ? String(campus.id) : campusId || "__missing", campus?.en ?? (campusId ? `Unrecognized selection (${campusId})` : "Not provided"), campus?.th);
      // Preferences are user-authored JSON. Only coerce scalar year values;
      // objects with custom toString/valueOf properties must not break a build.
      const year = typeof prefs.currentPlanYear === "number" || typeof prefs.currentPlanYear === "string" ? parsePlanYear(prefs.currentPlanYear) : null;
      increment(studyYears, year ? String(year) : "__missing", year ? `Year ${year}` : "Not provided");
    }
    return added;
  }

  function finish(): PlannerAnalytics {
    const readable = schedules.size - unreadableSchedules;
    return {
      generatedAt: new Date(now).toISOString(),
      nextRefreshAt: new Date(now + PLANNER_ANALYTICS_CACHE_SECONDS * 1000).toISOString(),
      scope: {
        coverage: "all", schedules: schedules.size, accounts: accounts.size, unreadableSchedules,
      },
      summary: {
        nonemptyPlans, uniqueCourses: courses.size, courseSelections,
        averageCourses: readable ? Math.round(courseSelections / readable * 10) / 10 : 0,
        profilesWithFaculty,
      },
      courses: ranked(courses), faculties: ranked(faculties), programs: ranked(programs),
      campuses: ranked(campuses), studyYears: ranked(studyYears), terms: ranked(terms), languages: ranked(languages),
      latestSaves: [...latestSaves].map(([date, count]) => ({ date, count })),
    };
  }
  return { addSchedules, addAccounts, finish };
}

export function buildPlannerAnalytics(input: {
  schedules: AnalyticsScheduleRow[];
  accounts: AnalyticsAccount[];
  now?: number;
}): PlannerAnalytics {
  const accumulator = createPlannerAnalyticsAccumulator(input.now);
  accumulator.addSchedules(input.schedules);
  accumulator.addAccounts(input.accounts);
  return accumulator.finish();
}
