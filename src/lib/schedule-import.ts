import { findConflicts } from "./schedule";
import type { SeedCourseReference, SeedExemptedCourseReference } from "./schedule-seed";
import type { Course, ExemptedCourse, PlannedCourse, ScheduleConflict } from "./types";

const DEFAULT_RESOLUTION_CONCURRENCY = 4;
const MAX_RESOLUTION_CONCURRENCY = 8;

type CourseApiResponse = {
  courses?: Course[];
};

type CourseFetcher = (
  input: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; headers?: { get: (name: string) => string | null }; json: () => Promise<unknown> }>;

export class MaintenanceModeError extends Error {
  constructor() {
    super("Service under maintenance");
    this.name = "MaintenanceModeError";
  }
}

export type MissingSeedCourse = {
  reference: SeedCourseReference;
  reason: "not-found" | "lookup-failed";
};

export type MissingSeedExemptedCourse = {
  reference: SeedExemptedCourseReference;
  reason: "not-found" | "lookup-failed";
};

export type ResolvedSeedCourse = {
  reference: SeedCourseReference;
  course: PlannedCourse;
  usedSectionFallback: boolean;
};

export type ResolvedSeedExemptedCourse = {
  reference: SeedExemptedCourseReference;
  course: ExemptedCourse;
  usedSectionFallback: boolean;
};

export type SeedResolutionResult = {
  resolved: ResolvedSeedCourse[];
  missing: MissingSeedCourse[];
  resolvedExempted?: ResolvedSeedExemptedCourse[];
  missingExempted?: MissingSeedExemptedCourse[];
};

export type ImportMode = "merge" | "replace";

export type ImportReplacement = {
  current: PlannedCourse;
  incoming: PlannedCourse;
};

export type MetadataField =
  | "reference"
  | "nameTh"
  | "nameEn"
  | "credits"
  | "studyTime"
  | "testTime"
  | "campus"
  | "instructor"
  | "note";

export type MetadataDifference = {
  field: MetadataField;
  before: string | number;
  after: string | number;
};

export type ImportMetadataChange = {
  current: PlannedCourse | null;
  incoming: PlannedCourse;
  differences: MetadataDifference[];
};

export type PlanConflict = ScheduleConflict & {
  planYear: PlannedCourse["planYear"];
  planTerm: PlannedCourse["planTerm"];
};

export type SharedPlanConflict = PlanConflict & {
  status: "existing" | "shared";
};

export type ScheduleImportPreview = {
  importedCourses: PlannedCourse[];
  importedExemptedCourses: ExemptedCourse[];
  additions: PlannedCourse[];
  exemptedAdditions: ExemptedCourse[];
  exemptedDuplicates: ExemptedCourse[];
  coursesMovedToExempted: PlannedCourse[];
  replacements: ImportReplacement[];
  duplicates: PlannedCourse[];
  missing: MissingSeedCourse[];
  missingExempted: MissingSeedExemptedCourse[];
  metadataChanges: ImportMetadataChange[];
  existingConflicts: PlanConflict[];
  sharedPlanConflicts: SharedPlanConflict[];
  introducedMergeConflicts: PlanConflict[];
  mergeResult: PlannedCourse[];
  mergeExemptedResult: ExemptedCourse[];
  replaceResult: PlannedCourse[];
  replaceExemptedResult: ExemptedCourse[];
};

const METADATA_FIELDS: Array<Exclude<MetadataField, "reference">> = [
  "nameTh",
  "nameEn",
  "credits",
  "studyTime",
  "testTime",
  "campus",
  "instructor",
  "note",
];

function lookupKey(reference: Pick<SeedCourseReference, "code" | "section" | "academicYear" | "semester">) {
  return `${reference.code}:${reference.section}:${reference.academicYear}:${reference.semester}`;
}

function planCourseKey(course: Pick<PlannedCourse, "planYear" | "planTerm" | "code">) {
  return `${course.planYear}:${course.planTerm}:${course.code}`;
}

function abortError() {
  const error = new Error("Import resolution cancelled.");
  error.name = "AbortError";
  return error;
}

function requireNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw abortError();
}

export async function resolveSeedCourseReferences(
  references: SeedCourseReference[],
  options: {
    exemptedReferences?: SeedExemptedCourseReference[];
    fetcher?: CourseFetcher;
    concurrency?: number;
    signal?: AbortSignal;
    onProgress?: (completed: number, total: number) => void;
  } = {},
): Promise<SeedResolutionResult> {
  const fetcher = options.fetcher ?? fetch;
  const concurrency = Math.max(1, Math.min(
    MAX_RESOLUTION_CONCURRENCY,
    Math.trunc(options.concurrency ?? DEFAULT_RESOLUTION_CONCURRENCY),
  ));
  const exemptedReferences = options.exemptedReferences ?? [];
  const uniqueLookups = Array.from(new Map(
    [...references, ...exemptedReferences].map((reference) => [lookupKey(reference), reference]),
  ).values());
  const loaded = new Map<string, { courses: Course[]; failed: boolean }>();
  let nextIndex = 0;
  let completed = 0;

  options.onProgress?.(0, uniqueLookups.length);
  const workers = Array.from({ length: Math.min(concurrency, uniqueLookups.length) }, async () => {
    while (true) {
      requireNotAborted(options.signal);
      const index = nextIndex;
      nextIndex += 1;
      if (index >= uniqueLookups.length) return;
      const reference = uniqueLookups[index];
      const key = lookupKey(reference);
      let courses: Course[] = [];
      let failed = false;

      try {
        const response = await fetcher(
          `/api/courses?q=${encodeURIComponent(reference.code)}&year=${reference.academicYear}&semester=${reference.semester}&section=${encodeURIComponent(reference.section)}`,
          { signal: options.signal },
        );
        requireNotAborted(options.signal);
        if (response.headers?.get("X-TUCC-Maintenance") === "1") throw new MaintenanceModeError();
        if (!response.ok) {
          failed = true;
        } else {
          const payload = await response.json() as CourseApiResponse;
          requireNotAborted(options.signal);
          courses = Array.isArray(payload.courses) ? payload.courses.filter((course) => (
            course.code === reference.code
            && course.section === reference.section
            && course.academicYear === reference.academicYear
            && course.semester === reference.semester
          )) : [];
        }
      } catch (error) {
        if (options.signal?.aborted || (error instanceof Error && error.name === "AbortError")) throw abortError();
        if (error instanceof MaintenanceModeError) throw error;
        failed = true;
      }

      loaded.set(key, { courses, failed });
      completed += 1;
      options.onProgress?.(completed, uniqueLookups.length);
    }
  });

  await Promise.all(workers);
  requireNotAborted(options.signal);

  const missing: MissingSeedCourse[] = [];
  const missingExempted: MissingSeedExemptedCourse[] = [];
  const resolvedByPlanCourse = new Map<string, ResolvedSeedCourse>();
  const resolvedByExemptedCourse = new Map<string, ResolvedSeedExemptedCourse>();
  for (const reference of references) {
    const result = loaded.get(lookupKey(reference));
    const byId = result?.courses.find((course) => course.id === reference.id);
    const course = byId ?? result?.courses.find((candidate) => candidate.section === reference.section);
    if (!course) {
      missing.push({ reference, reason: result?.failed ? "lookup-failed" : "not-found" });
      continue;
    }

    const resolved = {
      reference,
      course: { ...course, planYear: reference.planYear, planTerm: reference.planTerm },
      usedSectionFallback: !byId,
    } satisfies ResolvedSeedCourse;
    // A plan slot can contain one section of a course. If a malformed but
    // otherwise valid seed repeats it, the last reference wins deterministically.
    resolvedByPlanCourse.set(planCourseKey(resolved.course), resolved);
  }

  for (const reference of exemptedReferences) {
    const result = loaded.get(lookupKey(reference));
    const byId = result?.courses.find((course) => course.id === reference.id);
    const course = byId ?? result?.courses.find((candidate) => candidate.section === reference.section);
    if (!course) {
      missingExempted.push({ reference, reason: result?.failed ? "lookup-failed" : "not-found" });
      continue;
    }

    resolvedByExemptedCourse.set(reference.code, {
      reference,
      course,
      usedSectionFallback: !byId,
    });
  }

  return {
    resolved: Array.from(resolvedByPlanCourse.values()),
    missing,
    ...(exemptedReferences.length > 0 ? {
      resolvedExempted: Array.from(resolvedByExemptedCourse.values()),
      missingExempted,
    } : {}),
  };
}

function metadataDifferences(
  current: PlannedCourse,
  incoming: PlannedCourse,
): MetadataDifference[] {
  const differences: MetadataDifference[] = [];
  if (current.id !== incoming.id) {
    differences.push({ field: "reference", before: current.id, after: incoming.id });
  }
  for (const field of METADATA_FIELDS) {
    if (current[field] !== incoming[field]) {
      differences.push({ field, before: current[field], after: incoming[field] });
    }
  }
  return differences;
}

function isExactCourseDuplicate(current: PlannedCourse, incoming: PlannedCourse) {
  return current.academicYear === incoming.academicYear
    && current.semester === incoming.semester
    && current.section === incoming.section
    && metadataDifferences(current, incoming).length === 0;
}

export function applyScheduleImport(
  currentCourses: PlannedCourse[],
  importedCourses: PlannedCourse[],
  mode: ImportMode,
) {
  const uniqueImported = Array.from(new Map(
    importedCourses.map((course) => [planCourseKey(course), course]),
  ).values());
  if (mode === "replace") return uniqueImported;

  const merged = [...currentCourses];
  for (const incoming of uniqueImported) {
    const existingIndex = merged.findIndex((course) => planCourseKey(course) === planCourseKey(incoming));
    if (existingIndex < 0) {
      merged.push(incoming);
    } else if (!isExactCourseDuplicate(merged[existingIndex], incoming)) {
      merged[existingIndex] = incoming;
    }
  }
  return merged;
}

export function findPlanConflicts(courses: PlannedCourse[]): PlanConflict[] {
  const groups = new Map<string, PlannedCourse[]>();
  for (const course of courses) {
    const key = `${course.planYear}:${course.planTerm}`;
    groups.set(key, [...(groups.get(key) ?? []), course]);
  }

  return Array.from(groups.values()).flatMap((planCourses) => {
    const planYear = planCourses[0].planYear;
    const planTerm = planCourses[0].planTerm;
    return findConflicts(planCourses).map((conflict) => ({
      ...conflict,
      id: `${planYear}:${planTerm}:${conflict.id}`,
      planYear,
      planTerm,
    }));
  });
}

function conflictKey(conflict: PlanConflict) {
  const courses = [conflict.first, conflict.second].sort().join(":");
  return `${conflict.planYear}:${conflict.planTerm}:${conflict.kind}:${courses}:${conflict.detail}`;
}

export function createScheduleImportPreview(
  currentCourses: PlannedCourse[],
  resolution: SeedResolutionResult,
  currentExemptedCourses: ExemptedCourse[] = [],
): ScheduleImportPreview {
  const importedCourses = resolution.resolved.map(({ course }) => course);
  const importedExemptedCourses = resolution.resolvedExempted?.map(({ course }) => course) ?? [];
  const additions: PlannedCourse[] = [];
  const replacements: ImportReplacement[] = [];
  const duplicates: PlannedCourse[] = [];
  const metadataChanges: ImportMetadataChange[] = [];

  for (const resolved of resolution.resolved) {
    const incoming = resolved.course;
    const current = currentCourses.find((course) => planCourseKey(course) === planCourseKey(incoming));
    if (!current) {
      additions.push(incoming);
      if (resolved.usedSectionFallback && resolved.reference.id !== incoming.id) {
        metadataChanges.push({
          current: null,
          incoming,
          differences: [{ field: "reference", before: resolved.reference.id, after: incoming.id }],
        });
      }
      continue;
    }

    const differences = metadataDifferences(current, incoming);
    if (isExactCourseDuplicate(current, incoming)) {
      duplicates.push(incoming);
      continue;
    }
    if (current.section !== incoming.section) replacements.push({ current, incoming });
    if (differences.length > 0) metadataChanges.push({ current, incoming, differences });
  }

  const importedCourseCodes = new Set(importedCourses.map((course) => course.code));
  const importedExemptedCodes = new Set(importedExemptedCourses.map((course) => course.code));
  const coursesMovedToExempted = currentCourses.filter((course) => importedExemptedCodes.has(course.code));
  const mergeResult = applyScheduleImport(currentCourses, importedCourses, "merge")
    .filter((course) => !importedExemptedCodes.has(course.code));
  const replaceResult = applyScheduleImport(currentCourses, importedCourses, "replace");
  const currentExemptedByCode = new Map(currentExemptedCourses.map((course) => [course.code, course]));
  const exemptedAdditions = importedExemptedCourses.filter((course) => !currentExemptedByCode.has(course.code));
  const exemptedDuplicates = importedExemptedCourses.filter((course) => currentExemptedByCode.has(course.code));
  const mergeExemptedResult = [
    ...currentExemptedCourses.filter((course) => !importedCourseCodes.has(course.code) && !importedExemptedCodes.has(course.code)),
    ...importedExemptedCourses,
  ];
  const existingConflicts = findPlanConflicts(currentCourses);
  const existingConflictKeys = new Set(existingConflicts.map(conflictKey));
  const sharedPlanConflicts = findPlanConflicts(importedCourses).map((conflict) => ({
    ...conflict,
    status: existingConflictKeys.has(conflictKey(conflict)) ? "existing" as const : "shared" as const,
  }));
  const introducedMergeConflicts = findPlanConflicts(mergeResult)
    .filter((conflict) => !existingConflictKeys.has(conflictKey(conflict)));

  return {
    importedCourses,
    importedExemptedCourses,
    additions,
    exemptedAdditions,
    exemptedDuplicates,
    coursesMovedToExempted,
    replacements,
    duplicates,
    missing: resolution.missing,
    missingExempted: resolution.missingExempted ?? [],
    metadataChanges,
    existingConflicts,
    sharedPlanConflicts,
    introducedMergeConflicts,
    mergeResult,
    mergeExemptedResult,
    replaceResult,
    replaceExemptedResult: importedExemptedCourses,
  };
}
