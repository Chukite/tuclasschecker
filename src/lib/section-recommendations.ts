import { parseMeetings } from "./schedule";
import type { Course, Meeting, PlannedCourse, ScheduleConflict } from "./types";

const sectionCollator = new Intl.Collator("en", { numeric: true });

export function courseSectionKey(course: Pick<Course, "code" | "academicYear" | "semester">) {
  return `${course.code}:${course.academicYear}:${course.semester}`;
}

export type SectionRecommendation = {
  course: PlannedCourse;
  section: Course;
  removedConflicts: number;
};

/** Only the replaced course's pairs can change when testing another section. */
export function findSectionRecommendations(
  courses: PlannedCourse[],
  sectionsByCourse: Record<string, Course[]>,
  conflicts: ScheduleConflict[],
): SectionRecommendation[] {
  const classConflicts = conflicts.filter((conflict) => conflict.kind === "class");
  if (!classConflicts.length) return [];
  const conflictsByCode = new Map<string, number>();
  for (const conflict of classConflicts) {
    conflictsByCode.set(conflict.first, (conflictsByCode.get(conflict.first) ?? 0) + 1);
    conflictsByCode.set(conflict.second, (conflictsByCode.get(conflict.second) ?? 0) + 1);
  }
  const meetings = courses.flatMap(parseMeetings);
  const recommendations: SectionRecommendation[] = [];

  for (const course of courses) {
    const currentConflicts = conflictsByCode.get(course.code) ?? 0;
    if (!currentConflicts) continue;
    const unchangedConflicts = classConflicts.length - currentConflicts;
    const otherMeetingsByDay: Meeting[][] = Array.from({ length: 7 }, () => []);
    for (const meeting of meetings) {
      if (meeting.courseId !== course.id) otherMeetingsByDay[meeting.day].push(meeting);
    }
    let best: { section: Course; remainingConflicts: number } | undefined;
    for (const section of sectionsByCourse[courseSectionKey(course)] ?? []) {
      if (section.id === course.id || section.studyTime === course.studyTime) continue;
      const candidateMeetings = parseMeetings(section);
      if (!candidateMeetings.length) continue;
      let remainingConflicts = unchangedConflicts;
      for (const candidate of candidateMeetings) {
        for (const other of otherMeetingsByDay[candidate.day]) {
          if (candidate.courseId !== other.courseId && candidate.start < other.end && other.start < candidate.end) remainingConflicts += 1;
        }
      }
      if (remainingConflicts >= classConflicts.length) continue;
      if (!best || remainingConflicts < best.remainingConflicts
        || remainingConflicts === best.remainingConflicts && sectionCollator.compare(section.section, best.section.section) < 0) {
        best = { section, remainingConflicts };
      }
    }
    if (best) recommendations.push({ course, section: best.section, removedConflicts: classConflicts.length - best.remainingConflicts });
  }
  return recommendations;
}
