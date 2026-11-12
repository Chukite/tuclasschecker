import "server-only";

import { AppwriteServerError, appwriteQuery, appwriteServerFetch, tableRowsPath } from "@/lib/appwrite-server";
import { editUserScheduleCourses } from "@/lib/cloud-schedule-store";
import { COURSE_FIELDS, sanitizeCourseRow, type AppwriteRow } from "@/lib/course-catalog";
import { normalizeCourseCode } from "@/lib/course-code";
import { findConflicts, MAX_TERM_CREDITS } from "@/lib/schedule";
import type { Course, PlannedCourse } from "@/lib/types";
import { registrationNote, timetableCourse } from "./advisor";

export class ScheduleEditError extends Error {}

type Slot = Pick<PlannedCourse, "planYear" | "planTerm">;
const sameSlot = (a: Slot, b: Slot) => a.planYear === b.planYear && a.planTerm === b.planTerm;
const sameCode = (a: Course, b: Course) => normalizeCourseCode(a.code) === normalizeCourseCode(b.code);
const projectCourse = (course: Course) => ({ ...timetableCourse(course), courseId: course.id });

export async function resolveCatalogSection(sectionId: string): Promise<Course> {
  const tableId = process.env.APPWRITE_TABLE_ID || "class_sections";
  const fields = COURSE_FIELDS.filter((field) => !["capacity", "enrolled", "available"].includes(field));
  const params = new URLSearchParams({ "queries[]": appwriteQuery("select", undefined, fields) });
  let row: AppwriteRow;
  try {
    row = await appwriteServerFetch<AppwriteRow>(`${tableRowsPath(tableId, sectionId)}?${params}`, { redirect: "error" });
  } catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404 && ["row_not_found", "document_not_found"].includes(error.type)) {
      throw new ScheduleEditError("That section is no longer in the catalog. Look up the course again.");
    }
    throw error;
  }
  const course = sanitizeCourseRow(row);
  if (course.id !== sectionId || !normalizeCourseCode(course.code) || ![1, 2, 3].includes(course.semester)) {
    throw new ScheduleEditError("That section could not be matched to a published course and term.");
  }
  return course;
}

function enforceSlotRules(course: PlannedCourse, others: PlannedCourse[]) {
  // The planner restores courses to their published semester when reloaded.
  if ([1, 2, 3].includes(course.semester) && course.semester !== course.planTerm) {
    throw new ScheduleEditError("Choose a catalog section in the destination term. The planner keeps each published section in its own semester.");
  }
  if (others.some((other) => sameCode(other, course))) {
    throw new ScheduleEditError("This course already has a section in the destination slot. Edit that entry or choose another slot.");
  }
  const credits = [course, ...others].reduce((sum, item) => sum + (Number.parseFloat(item.credits) || 0), 0);
  if (credits > MAX_TERM_CREDITS) {
    throw new ScheduleEditError(`This would exceed the planner's ${MAX_TERM_CREDITS}-credit limit for one slot.`);
  }
}

function changeResult(status: string, course: PlannedCourse, slot: Slot, others: PlannedCourse[]) {
  const conflicts = [];
  const boundedTimes = (item: Course) => ({ ...item, studyTime: item.studyTime.slice(0, 1024), testTime: item.testTime.slice(0, 1024) });
  const candidate = boundedTimes(course);
  for (const other of others) {
    if (other.academicYear !== course.academicYear || other.semester !== course.semester) continue;
    conflicts.push(...findConflicts([candidate, boundedTimes(other)]).slice(0, 20 - conflicts.length).map(
      ({ kind, first, second, detail }) => ({ kind, first, second, detail }),
    ));
    if (conflicts.length === 20) break;
  }
  return {
    status, slot, course: projectCourse(course), conflicts,
    note: `Conflicts use known times for sections in the same TU academic term. ${registrationNote}`,
  };
}

function findSource(courses: PlannedCourse[], courseId: string, slot: Slot) {
  const matches = courses.filter((course) => course.id === courseId && sameSlot(course, slot));
  if (matches.length > 1) throw new ScheduleEditError("More than one entry matched. Check the saved timetable before making a change.");
  return matches[0];
}

export function addScheduleCourse(userId: string, slot: Slot, section: Course) {
  return editUserScheduleCourses(userId, slot, (current) => {
    const planned = { ...section, ...slot };
    const inSlot = current.courses.filter((course) => sameSlot(course, slot));
    const existing = findSource(inSlot, section.id, slot);
    if (existing) {
      return { result: changeResult("unchanged", existing, slot, inSlot.filter((course) => course !== existing)) };
    }
    if (current.exemptedCourses?.some((course) => sameCode(course, section))) {
      throw new ScheduleEditError("This course is marked as exempted. Restore it from the planner if you want to schedule it.");
    }
    enforceSlotRules(planned, inSlot);
    return { courses: [...current.courses, planned], result: changeResult("added", planned, slot, inSlot) };
  });
}

export function editScheduleCourse(userId: string, source: Slot, courseId: string, target: Slot, section?: Course) {
  return editUserScheduleCourses(userId, source, (current) => {
    const original = findSource(current.courses, courseId, source);
    if (!original) throw new ScheduleEditError("This entry is no longer in the specified slot. Read the saved timetable again.");
    if (section && !sameCode(original, section)) {
      throw new ScheduleEditError("The replacement section must be for the same course.");
    }
    const others = current.courses.filter((course) => course !== original && sameSlot(course, target));
    if (sameSlot(source, target) && (!section || section.id === original.id)) {
      return { result: changeResult("unchanged", original, target, others) };
    }
    const planned = { ...(section ?? original), ...target, progressStatus: original.progressStatus };
    enforceSlotRules(planned, others);
    return {
      courses: current.courses.map((course) => course === original ? planned : course),
      result: { ...changeResult("updated", planned, target, others), previous: { slot: source, course: projectCourse(original) } },
    };
  });
}

export function removeScheduleCourse(userId: string, slot: Slot, courseId: string) {
  return editUserScheduleCourses<Record<string, unknown>>(userId, slot, (current) => {
    const original = findSource(current.courses, courseId, slot);
    if (!original) return { result: { status: "not-in-slot", slot } };
    return {
      courses: current.courses.filter((course) => course !== original),
      result: { status: "removed", slot, course: projectCourse(original) },
    };
  });
}
