import { normalizeCourseCode } from "./course-code";
export type * from "./curriculum";
export { normalizeCourseCode, normalizeCourseGroupAssignmentKey } from "./course-code";
import type { AcademicHistoryEntry, CourseProgressStatus, ExemptedCourse, Language, PlannedCourse } from "./types";
import type { StudyYear, StudyTerm, CurriculumFaculty, RequirementGroupDefinition, RequirementDefinition, CurriculumCourseList, CurriculumOptionPoolTarget, CurriculumProgram, CurriculumFocus, CurriculumPathway, RequirementProgressStatus, CourseProgressOverrides, CourseGroupAssignments, RequirementProgress, PlannedCourseProgress, RequirementGroupProgress, GraduationProgress } from "./curriculum";


/** Parse a target only when its amount appears near an elective/choice cue in the same source heading. */
export function parseCurriculumOptionPoolTarget(
  groupTh: string | null,
  groupEn: string | null,
): CurriculumOptionPoolTarget | null {
  const parseOneLabel = (label: string | null): CurriculumOptionPoolTarget | null => {
    const text = label?.trim() ?? "";
    const hasPoolCue = /วิชาเลือก|บังคับเลือก|เลือกเสรี|เลือกศึกษา|เลือกจาก|เลือกหนึ่ง|elective|choice|choose|select/i;
    if (!text || !hasPoolCue.test(text) || /ไม่เกิน|สูงสุด|up to|maximum|max\./i.test(text)) return null;

    const cuePattern = /วิชาเลือก|บังคับเลือก|เลือกเสรี|เลือกศึกษา|เลือกจาก|เลือกหนึ่ง|elective|choice|choose|select/gi;
    const cues: number[] = [];
    let cueMatch: RegExpExecArray | null;
    while ((cueMatch = cuePattern.exec(text))) cues.push(cueMatch.index);

    const creditPattern = /(\d+(?:\.\d+)?)\s*[-–]?\s*(?:หน่วยกิต|เครดิต|credits?|credit units?)/gi;
    const creditMatches: { index: number; value: number }[] = [];
    let creditMatch: RegExpExecArray | null;
    while ((creditMatch = creditPattern.exec(text))) creditMatches.push({ index: creditMatch.index, value: Number(creditMatch[1]) });
    const specificCreditMatch = creditMatches
      .map((match) => ({ ...match, distance: Math.min(...cues.map((cue) => Math.abs(cue - match.index))) }))
      .filter((match) => match.distance <= 40 && match.value > 0)
      .sort((left, right) => left.distance - right.distance)[0];

    const target: CurriculumOptionPoolTarget = {};
    if (specificCreditMatch) target.requiredCredits = specificCreditMatch.value;
    const thaiCourseMatch = text.match(/(?:บังคับ\s*)?เลือก\s*(\d+)\s*วิชา/i);
    const englishCourseMatch = text.match(/\b(?:choose|select)\s+(\d+)(?:\s+of\s+\d+)?\s*(?:courses?|subjects?)\b/i);
    const requiredCourses = thaiCourseMatch ? Number(thaiCourseMatch[1])
      : englishCourseMatch ? Number(englishCourseMatch[1])
        : undefined;
    if (requiredCourses && requiredCourses > 0) target.requiredCourses = requiredCourses;

    return target.requiredCredits !== undefined || target.requiredCourses !== undefined ? target : null;
  };

  const thaiTarget = parseOneLabel(groupTh);
  const englishTarget = parseOneLabel(groupEn);
  if (thaiTarget?.requiredCredits !== undefined && englishTarget?.requiredCredits !== undefined
    && thaiTarget.requiredCredits !== englishTarget.requiredCredits) return null;
  if (thaiTarget?.requiredCourses !== undefined && englishTarget?.requiredCourses !== undefined
    && thaiTarget.requiredCourses !== englishTarget.requiredCourses) return null;

  const target: CurriculumOptionPoolTarget = {};
  const requiredCredits = thaiTarget?.requiredCredits ?? englishTarget?.requiredCredits;
  const requiredCourses = thaiTarget?.requiredCourses ?? englishTarget?.requiredCourses;
  if (requiredCredits !== undefined) target.requiredCredits = requiredCredits;
  if (requiredCourses !== undefined) target.requiredCourses = requiredCourses;
  return target.requiredCredits !== undefined || target.requiredCourses !== undefined ? target : null;
}

export function facultyName(faculty: CurriculumFaculty, language: Language) {
  return language === "th" ? faculty.nameTh : faculty.nameEn;
}

export function programName(program: CurriculumProgram, language: Language) {
  const preferred = language === "th" ? program.nameTh : program.nameEn;
  const fallback = language === "th" ? program.nameEn : program.nameTh;
  // Inventory rows sometimes only have one published language. Prefer the
  // available official name to a machine-generated translation.
  return preferred || fallback;
}

export function pathwayName(pathway: CurriculumPathway, language: Language) {
  const preferred = language === "th" ? pathway.nameTh : pathway.nameEn;
  const fallback = language === "th" ? pathway.nameEn : pathway.nameTh;
  return preferred || fallback;
}

export function focusOptionName(option: CurriculumFocus, language: Language) {
  const preferred = language === "th" ? option.nameTh : option.nameEn;
  const fallback = language === "th" ? option.nameEn : option.nameTh;
  return preferred || fallback;
}

export function findCurriculumFocusOption(
  program: CurriculumProgram | null,
  focusId: string | null,
  pathwayId: string | null = null,
) {
  if (!program || !focusId) return null;
  const pathway = program.pathways.find((item) => item.id === pathwayId);
  if (pathway?.focusOptions?.length) {
    return pathway.focusOptions.find((option) => option.id === focusId) ?? null;
  }
  return program.focusOptions?.find((option) => option.id === focusId) ?? null;
}

/**
 * Returns the choices that apply to the selected route. A route-specific list
 * wins over program-level choices; when a route does not publish its own
 * choices, the program-level list remains available.
 */
export function focusOptionsForProgram(
  program: CurriculumProgram | null,
  pathwayId: string | null = null,
) {
  if (!program) return [];
  const pathway = program.pathways.find((item) => item.id === pathwayId);
  return pathway?.focusOptions?.length ? pathway.focusOptions : (program.focusOptions ?? []);
}

export function curriculumSourceHref(source: string) {
  const explicitUrl = source.match(/https?:\/\/[^\s,;]+/i)?.[0];
  if (explicitUrl) return explicitUrl.replace(/[).]+$/, "");

  const bareDomain = source.match(/\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s,;]*)?/i)?.[0];
  return bareDomain ? `https://${bareDomain.replace(/[).]+$/, "")}` : null;
}

export function courseGroupAssignmentKey(
  programId: string,
  pathwayId: string | null,
  focusId: string | null,
  code: string,
) {
  return [programId, pathwayId ?? "", focusId ?? "", normalizeCourseCode(code)].join("::");
}

export function termPosition(year: StudyYear, term: StudyTerm) {
  return (year - 1) * 3 + term;
}

export function courseProgressStatus(
  course: Pick<PlannedCourse, "planYear" | "planTerm">,
  currentPlanYear: StudyYear,
  currentPlanTerm: StudyTerm,
): CourseProgressStatus {
  const coursePosition = termPosition(course.planYear, course.planTerm);
  const currentPosition = termPosition(currentPlanYear, currentPlanTerm);
  if (coursePosition < currentPosition) return "completed";
  if (coursePosition === currentPosition) return "in-progress";
  return "planned";
}

function numericCredits(course: Pick<PlannedCourse, "credits">) {
  const credits = Number.parseFloat(course.credits);
  return Number.isFinite(credits) && credits > 0 ? credits : 0;
}

function isCourseProgressStatus(value: unknown): value is CourseProgressStatus {
  return value === "completed" || value === "in-progress" || value === "planned";
}

function statusFromThreshold(
  completed: number,
  inProgress: number,
  planned: number,
  threshold: number,
): RequirementProgressStatus {
  if (completed >= threshold) return "completed";
  if (completed + inProgress >= threshold) return "in-progress";
  if (completed + inProgress + planned >= threshold) return "planned";
  return "missing";
}

function uniqueCourses(courses: PlannedCourse[]) {
  const byCode = new Map<string, PlannedCourse>();
  for (const course of courses) {
    const code = normalizeCourseCode(course.code);
    if (!code) continue;
    const existing = byCode.get(code);
    // A course only counts once. When it appears twice in a plan, the earliest
    // occurrence is the most useful evidence until grade data exists.
    if (!existing || termPosition(course.planYear, course.planTerm) < termPosition(existing.planYear, existing.planTerm)) {
      byCode.set(code, course);
    }
  }
  return [...byCode.values()];
}

function normalizeRequirementGroups(
  requirements: RequirementDefinition[],
  explicitGroups: RequirementGroupDefinition[],
) {
  const groups = new Map<string, RequirementGroupDefinition>();
  explicitGroups.forEach((group) => groups.set(group.id, group));

  // Existing detailed definitions predate the hierarchical model. Treat each
  // one as a leaf group when its curriculum has no explicit headings so older
  // programs immediately receive the same course-by-course view.
  requirements.forEach((requirement) => {
    const id = requirement.groupId ?? requirement.id;
    const existing = groups.get(id);
    if (existing) {
      const updated = {
        ...existing,
        ...(existing.requiredCredits === undefined && requirement.requiredCredits !== undefined
          ? { requiredCredits: requirement.requiredCredits }
          : {}),
        ...(existing.requiredCourses === undefined && requirement.requiredCourses !== undefined
          ? { requiredCourses: requirement.requiredCourses }
          : {}),
        ...(!existing.courseCodes?.length && requirement.courseCodes?.length
          ? { courseCodes: requirement.courseCodes }
          : {}),
        ...(!existing.coursePrefixes?.length && requirement.coursePrefixes?.length
          ? { coursePrefixes: requirement.coursePrefixes }
          : {}),
      };
      groups.set(id, updated);
      return;
    }
    groups.set(id, {
      id,
      nameTh: requirement.nameTh,
      nameEn: requirement.nameEn,
      requiredCredits: requirement.requiredCredits,
      requiredCourses: requirement.requiredCourses,
      courseCodes: requirement.courseCodes,
      coursePrefixes: requirement.coursePrefixes,
      isFallback: true,
    });
  });

  return [...groups.values()];
}

function courseCodeSetKey(codes: string[] | undefined) {
  const normalized = [...new Set((codes ?? []).map(normalizeCourseCode).filter(Boolean))].sort();
  return normalized.length ? normalized.join("|") : "";
}

function normalizedGroupLabel(value: string) {
  return value.trim().replace(/^\s*\d+(?:\.\d+)*[.)]?\s*/, "").replace(/\s+/g, " ").toLocaleLowerCase();
}

function sourceOptionRequirementGroups(
  courseList: CurriculumCourseList | undefined,
  structuralGroups: RequirementGroupDefinition[],
): RequirementGroupDefinition[] {
  if (!courseList || courseList.sourceKind === "course-offering") return [];
  const groupedCourses = new Map<string, {
    category: "choice" | "elective";
    groupTh: string | null;
    groupEn: string | null;
    majorHeading: string | null;
    codes: Set<string>;
    optionRoutes: Map<string, { nameTh: string; nameEn: string; codes: Set<string> }>;
  }>();

  for (const course of courseList.courses) {
    if ((course.category !== "choice" && course.category !== "elective") || !course.code) continue;
    const groupTh = course.groupTh?.trim() || null;
    const groupEn = course.groupEn?.trim() || null;
    const majorHeading = course.majorHeading?.trim() || null;
    const key = JSON.stringify([
      course.category,
      groupTh?.toLocaleLowerCase() ?? "",
      groupEn?.toLocaleLowerCase() ?? "",
      majorHeading?.toLocaleLowerCase() ?? "",
    ]);
    const group = groupedCourses.get(key) ?? {
      category: course.category,
      groupTh,
      groupEn,
      majorHeading,
      codes: new Set<string>(),
      optionRoutes: new Map(),
    };
    const code = normalizeCourseCode(course.code);
    if (code) group.codes.add(code);
    const routeTh = course.optionGroupTh?.trim() ?? "";
    const routeEn = course.optionGroupEn?.trim() ?? "";
    if (code && (routeTh || routeEn)) {
      const routeKey = JSON.stringify([routeTh.toLocaleLowerCase(), routeEn.toLocaleLowerCase()]);
      const route = group.optionRoutes.get(routeKey) ?? { nameTh: routeTh || routeEn, nameEn: routeEn || routeTh, codes: new Set<string>() };
      route.codes.add(code);
      group.optionRoutes.set(routeKey, route);
    }
    groupedCourses.set(key, group);
  }

  const pools = [...groupedCourses].flatMap(([key, group]) => {
    const target = parseCurriculumOptionPoolTarget(group.groupTh, group.groupEn);
    const courseCodes = [...group.codes].sort();
    if (!courseCodes.length) return [];
    const sourceLabels = [group.groupTh, group.groupEn, group.majorHeading]
      .filter((label): label is string => Boolean(label?.trim()))
      .map(normalizedGroupLabel);
    const parentCandidates = structuralGroups.filter((candidate) =>
      !sameCourseCodeSet(candidate.courseCodes, courseCodes)
        && [candidate.nameTh, candidate.nameEn].some((label) => sourceLabels.includes(normalizedGroupLabel(label))),
    );
    const parentId = parentCandidates.length === 1 ? parentCandidates[0].id : undefined;
    const hashInput = JSON.stringify([courseList.sourceDocument, key]);
    let hash = 2166136261;
    for (let index = 0; index < hashInput.length; index += 1) {
      hash = Math.imul(hash ^ hashInput.charCodeAt(index), 16777619);
    }
    const typeTh = group.category === "elective" ? "วิชาเลือก" : "วิชาบังคับเลือก";
    const typeEn = group.category === "elective" ? "Elective courses" : "Choice courses";
    const nameTh = [group.groupTh || typeTh, group.majorHeading].filter(Boolean).join(" · ");
    const nameEn = [group.groupEn || typeEn, group.majorHeading].filter(Boolean).join(" · ");
    const optionRoutes = [...group.optionRoutes.values()].flatMap((route) => {
      const routeCodes = [...route.codes].sort();
      return routeCodes.length ? [{ nameTh: route.nameTh, nameEn: route.nameEn, courseCodes: routeCodes }] : [];
    });
    const hasExclusiveRoutes = optionRoutes.length > 1
      && (/เลือกหนึ่งเส้นทาง/i.test(`${group.groupTh ?? ""} ${group.groupEn ?? ""}`)
        || /choose\s+one\b.*route/i.test(`${group.groupTh ?? ""} ${group.groupEn ?? ""}`));
    return [{
      id: `source-option-${(hash >>> 0).toString(36)}`,
      nameTh,
      nameEn,
      ...(parentId ? { parentId } : {}),
      courseCodes,
      matchPriority: 500,
      isSelectablePool: true,
      targetUnconfirmed: !target,
      ...(hasExclusiveRoutes ? { exclusiveCourseGroups: optionRoutes } : {}),
      ...(target ?? {}),
    }];
  });

  // One course cannot fill two independently required pools. If source headings
  // overlap, leave those pools visible in the catalog but do not guess how the
  // curriculum intends the course to be counted.
  const appearances = new Map<string, number>();
  pools.forEach((pool) => pool.courseCodes?.forEach((code) => {
    appearances.set(code, (appearances.get(code) ?? 0) + 1);
  }));
  return pools.filter((pool) => (pool.courseCodes ?? []).every((code) => appearances.get(code) === 1));
}

function sameCourseCodeSet(left: string[] | undefined, right: string[] | undefined) {
  const leftKey = courseCodeSetKey(left);
  return Boolean(leftKey && leftKey === courseCodeSetKey(right));
}

function requirementMatchesCode(
  requirement: Pick<RequirementDefinition, "courseCodes" | "coursePrefixes">,
  code: string,
) {
  const codeSet = new Set((requirement.courseCodes || []).map(normalizeCourseCode));
  const prefixes = (requirement.coursePrefixes || []).map(normalizeCourseCode);
  const exact = codeSet.has(code);
  return { exact, matched: exact || prefixes.some((prefix) => code.startsWith(prefix)) };
}

function groupDepth(group: RequirementGroupDefinition, byId: Map<string, RequirementGroupDefinition>) {
  let depth = 0;
  let parentId = group.parentId;
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    depth += 1;
    parentId = byId.get(parentId)?.parentId;
  }
  return depth;
}

function statusFromCourseRecords(
  records: Pick<PlannedCourseProgress, "status" | "credits">[],
  thresholdCredits?: number,
  thresholdCourses?: number,
) {
  const completedCredits = records
    .filter((record) => record.status === "completed")
    .reduce((sum, record) => sum + record.credits, 0);
  const inProgressCredits = records
    .filter((record) => record.status === "in-progress")
    .reduce((sum, record) => sum + record.credits, 0);
  const plannedCredits = records
    .filter((record) => record.status === "planned")
    .reduce((sum, record) => sum + record.credits, 0);

  const targetStatuses: RequirementProgressStatus[] = [];
  if (thresholdCredits && thresholdCredits > 0) {
    targetStatuses.push(statusFromThreshold(completedCredits, inProgressCredits, plannedCredits, thresholdCredits));
  }
  if (thresholdCourses && thresholdCourses > 0) {
    targetStatuses.push(statusFromThreshold(
      records.filter((record) => record.status === "completed").length,
      records.filter((record) => record.status === "in-progress").length,
      records.filter((record) => record.status === "planned").length,
      thresholdCourses,
    ));
  }
  if (targetStatuses.length) {
    if (targetStatuses.every((status) => status === "completed")) return "completed" as const;
    if (targetStatuses.every((status) => status === "completed" || status === "in-progress")) return "in-progress" as const;
    if (targetStatuses.every((status) => status !== "missing")) return "planned" as const;
    return "missing" as const;
  }
  if (!records.length) return "missing" as const;
  if (records.every((record) => record.status === "completed")) return "completed" as const;
  if (records.some((record) => record.status === "in-progress")) return "in-progress" as const;
  return "planned" as const;
}

function bestExclusiveCourseGroupRecords(
  group: Pick<RequirementGroupDefinition, "exclusiveCourseGroups" | "requiredCredits" | "requiredCourses" | "courseCodes">,
  records: Pick<PlannedCourseProgress, "code" | "status" | "credits">[],
) {
  if (!group.exclusiveCourseGroups?.length) return records;
  const requiredCourses = group.requiredCourses ?? (group.requiredCredits ? undefined : group.courseCodes?.length);
  const statusRank: Record<RequirementProgressStatus, number> = {
    completed: 3,
    "in-progress": 2,
    planned: 1,
    missing: 0,
  };
  const routeProgress = group.exclusiveCourseGroups.map((route) => {
    const routeCodes = new Set(route.courseCodes.map(normalizeCourseCode));
    const routeRecords = records.filter((record) => routeCodes.has(normalizeCourseCode(record.code)));
    const status = statusFromCourseRecords(routeRecords, group.requiredCredits, requiredCourses);
    const scheduledCredits = routeRecords.reduce((sum, record) => sum + record.credits, 0);
    const completedCredits = routeRecords
      .filter((record) => record.status === "completed")
      .reduce((sum, record) => sum + record.credits, 0);
    return { records: routeRecords, status, scheduledCredits, completedCredits };
  });
  routeProgress.sort((left, right) => statusRank[right.status] - statusRank[left.status]
    || right.scheduledCredits - left.scheduledCredits
    || right.completedCredits - left.completedCredits);
  return routeProgress[0]?.records ?? [];
}

export function calculateGraduationProgress(
  courses: PlannedCourse[],
  program: CurriculumProgram,
  currentPlanYear: StudyYear | null = null,
  currentPlanTerm: StudyTerm | null = null,
  pathwayId: string | null = null,
  courseStatuses: CourseProgressOverrides = {},
  focusId: string | null = null,
  groupAssignments: CourseGroupAssignments = {},
  academicHistory: AcademicHistoryEntry[] = [],
  exemptedCourses: ExemptedCourse[] = [],
): GraduationProgress {
  const planRecords = uniqueCourses(courses).map((course) => {
    const code = normalizeCourseCode(course.code);
    const explicitStatus = courseStatuses[code] ?? course.progressStatus;
    return {
      course,
      code,
      credits: numericCredits(course),
      source: "plan" as const,
      status: isCourseProgressStatus(explicitStatus)
        ? explicitStatus
        : currentPlanYear !== null && currentPlanTerm !== null
          ? courseProgressStatus(course, currentPlanYear, currentPlanTerm)
          : "planned",
    };
  });
  const uniqueExemptions = new Map<string, ExemptedCourse>();
  exemptedCourses.forEach((course) => {
    const code = normalizeCourseCode(course.code);
    if (code && !uniqueExemptions.has(code)) uniqueExemptions.set(code, course);
  });
  const exemptionRecords = [...uniqueExemptions.entries()].map(([code, course]) => ({
    course: {
      ...course,
      planYear: 1,
      planTerm: 1 as StudyTerm,
      progressStatus: "completed" as const,
    },
    code,
    credits: numericCredits(course),
    status: "completed" as const,
    source: "exemption" as const,
  }));
  const historyRecords = academicHistory
    .filter((record) => record.status === "completed" || record.status === "transfer")
    .map((record, index) => {
      const transferId = normalizeCourseCode(record.id).slice(-8) || String(index + 1);
      const code = normalizeCourseCode(record.code || `TR${transferId}`);
      const label = record.name.trim() || code;
      const course: PlannedCourse = {
        id: `academic-history:${record.id}`,
        academicYear: record.academicYear ?? 0,
        semester: record.term ?? 1,
        code,
        nameTh: label,
        nameEn: label,
        section: "",
        credits: String(record.credits),
        studyTime: "",
        testTime: "",
        campus: "",
        instructor: "",
        capacity: 0,
        enrolled: 0,
        available: 0,
        note: "",
        planYear: record.studyYear ?? 1,
        planTerm: record.term ?? 1,
        progressStatus: "completed",
      };
      return {
        course,
        code,
        credits: record.credits,
        status: "completed" as const,
        source: "history" as const,
        historyOrigin: record.origin ?? "manual",
      };
    });

  // A recorded completion remains authoritative after the student removes the
  // course from the timetable. Count each course code once, preferring history
  // when both sources contain the same course.
  const recordsByCode = new Map<
    string,
    (typeof planRecords)[number] | (typeof historyRecords)[number] | (typeof exemptionRecords)[number]
  >();
  planRecords.forEach((record) => recordsByCode.set(record.code, record));
  exemptionRecords.forEach((record) => recordsByCode.set(record.code, record));
  historyRecords.forEach((record) => recordsByCode.set(record.code, record));
  const courseRecords = [...recordsByCode.values()];

  const pathway = program.pathways.find((item) => item.id === pathwayId);
  const focus = findCurriculumFocusOption(program, focusId, pathwayId);
  const replacementGroupIds = new Set(focus?.replaceRequirementGroupIds ?? []);
  const baseRequirements = pathway?.requirements ?? program.requirements;
  const baseGroups = pathway?.requirementGroups ?? program.requirementGroups ?? [];
  // A focus can either add an auditable group (for example a concentration
  // beside a common core) or replace a generic source group (for example a
  // shared emphasis placeholder). Keep this choice explicit in curriculum
  // data instead of assuming every major has the same shape.
  const sourceRequirements: RequirementDefinition[] = [
    ...baseRequirements.filter((requirement) => !replacementGroupIds.has(requirement.groupId ?? requirement.id)),
    ...(focus?.requirements ?? []),
  ];
  const sourceGroups: RequirementGroupDefinition[] = [
    ...baseGroups.filter((group) => !replacementGroupIds.has(group.id)),
    ...(focus?.requirementGroups ?? []),
  ];
  const activeCourseList = pathway?.courseList ?? program.courseList;
  // Reviewed pools already define their complete eligibility and alternatives.
  // A source heading beneath one route must not create a second, independent
  // group that steals its courses or bypasses the mutually exclusive choices.
  const authoredOptionCodes = new Set([...baseGroups, ...(focus?.requirementGroups ?? [])]
    .filter((group) => group.isSelectablePool && group.courseCodes?.length)
    .flatMap((group) => group.courseCodes!.map(normalizeCourseCode)));
  const seenOptionCodeSets = new Set<string>();
  const inferSourcePools = !(pathway?.useExplicitRequirementGroupsOnly ?? program.useExplicitRequirementGroupsOnly);
  for (const optionGroup of inferSourcePools ? sourceOptionRequirementGroups(activeCourseList, sourceGroups) : []) {
    if (optionGroup.courseCodes?.length && optionGroup.courseCodes.every((code) =>
      authoredOptionCodes.has(normalizeCourseCode(code)),
    )) continue;
    const codeSet = courseCodeSetKey(optionGroup.courseCodes);
    if (!codeSet || seenOptionCodeSets.has(codeSet)) continue;
    seenOptionCodeSets.add(codeSet);

    const requirementIndex = sourceRequirements.findIndex((requirement) =>
      sameCourseCodeSet(requirement.courseCodes, optionGroup.courseCodes),
    );
    const existingRequirement = requirementIndex >= 0 ? sourceRequirements[requirementIndex] : undefined;
    const groupIndex = sourceGroups.findIndex((group) => sameCourseCodeSet(group.courseCodes, optionGroup.courseCodes));
    const existingGroup = groupIndex >= 0 ? sourceGroups[groupIndex] : undefined;
    const linkedParentGroup = existingRequirement?.groupId
      ? sourceGroups.find((group) => group.id === existingRequirement.groupId)
      : undefined;
    const groupId = existingGroup?.id ?? optionGroup.id;
    const requiredCredits = existingGroup?.requiredCredits ?? existingRequirement?.requiredCredits ?? optionGroup.requiredCredits;
    const requiredCourses = existingGroup?.requiredCourses ?? existingRequirement?.requiredCourses ?? optionGroup.requiredCourses;

    if (existingRequirement && requirementIndex >= 0) {
      sourceRequirements[requirementIndex] = {
        ...existingRequirement,
        groupId,
        requiresGroupMatch: existingRequirement.requiresGroupMatch ?? true,
        ...(existingRequirement.requiredCredits === undefined && requiredCredits !== undefined ? { requiredCredits } : {}),
        ...(existingRequirement.requiredCourses === undefined && requiredCourses !== undefined ? { requiredCourses } : {}),
      };
    } else if (requiredCredits !== undefined || requiredCourses !== undefined) {
      sourceRequirements.push({
        id: `${groupId}-source-option`,
        nameTh: existingGroup?.nameTh ?? optionGroup.nameTh,
        nameEn: existingGroup?.nameEn ?? optionGroup.nameEn,
        type: requiredCredits !== undefined ? "credits" : "courses",
        ...(requiredCredits !== undefined ? { requiredCredits } : {}),
        ...(requiredCourses !== undefined ? { requiredCourses } : {}),
        courseCodes: optionGroup.courseCodes,
        groupId,
        requiresGroupMatch: true,
      });
    }

    if (existingGroup && groupIndex >= 0) {
      sourceGroups[groupIndex] = {
        ...existingGroup,
        ...(existingGroup.requiredCredits === undefined && requiredCredits !== undefined ? { requiredCredits } : {}),
        ...(existingGroup.requiredCourses === undefined && requiredCourses !== undefined ? { requiredCourses } : {}),
        ...(!existingGroup.courseCodes?.length ? { courseCodes: optionGroup.courseCodes } : {}),
        ...(!existingGroup.exclusiveCourseGroups?.length && optionGroup.exclusiveCourseGroups?.length
          ? { exclusiveCourseGroups: optionGroup.exclusiveCourseGroups }
          : {}),
        isSelectablePool: true,
        targetUnconfirmed: requiredCredits === undefined && requiredCourses === undefined,
      };
    } else {
      sourceGroups.push({
        ...optionGroup,
        id: groupId,
        ...(!existingGroup && (linkedParentGroup?.id ?? optionGroup.parentId)
          ? { parentId: linkedParentGroup?.id ?? optionGroup.parentId }
          : {}),
        ...(requiredCredits !== undefined ? { requiredCredits } : {}),
        ...(requiredCourses !== undefined ? { requiredCourses } : {}),
        targetUnconfirmed: requiredCredits === undefined && requiredCourses === undefined,
      });
    }
  }
  const totalCredits = focus?.totalCredits ?? pathway?.totalCredits ?? program.totalCredits;
  const groupDefinitions = normalizeRequirementGroups(sourceRequirements, sourceGroups);
  const groupById = new Map(groupDefinitions.map((group) => [group.id, group]));
  const nonCreditCodes = new Set((program.nonCreditCourseCodes ?? []).map(normalizeCourseCode));
  const allowedInGroup = (groupId: string, code: string) => {
    const seen = new Set<string>();
    let group = groupById.get(groupId);
    const number = code.match(/^[A-Z]+(\d{3})[A-Z]?$/)?.[1];
    const level = number ? Math.floor(Number(number) / 100) * 100 : null;
    while (group && !seen.has(group.id)) {
      seen.add(group.id);
      if (group.excludeCourseCodes?.some((candidate) => normalizeCourseCode(candidate) === code)
          || group.excludeCoursePrefixes?.some((prefix) => code.startsWith(normalizeCourseCode(prefix)))
          || (level !== null && group.excludeCourseLevels?.includes(level))) return false;
      group = group.parentId ? groupById.get(group.parentId) : undefined;
    }
    return true;
  };

  const detailedCourseProgress: PlannedCourseProgress[] = courseRecords.map((record) => {
    const requirementIds: string[] = [];
    const candidateScores = new Map<string, number>();
    const candidateOrder = new Map<string, number>();
    const scoreCandidate = (groupId: string, score: number, order: number) => {
      if (nonCreditCodes.has(record.code) || !groupById.has(groupId) || !allowedInGroup(groupId, record.code)) return;
      const previous = candidateScores.get(groupId);
      if (previous === undefined || score > previous) {
        candidateScores.set(groupId, score);
        candidateOrder.set(groupId, order);
      }
    };

    sourceRequirements.forEach((requirement, index) => {
      const match = requirementMatchesCode(requirement, record.code);
      if (!match.matched) return;
      requirementIds.push(requirement.id);
      const groupId = requirement.groupId ?? requirement.id;
      // Exact course-code matches always outrank a broad prefix rule. The
      // group's explicit priority then lets a curriculum author resolve ties.
      const group = groupById.get(groupId);
      scoreCandidate(
        groupId,
        (match.exact ? 10_000 : 1_000) + (group?.matchPriority ?? 0) + (group ? groupDepth(group, groupById) * 100 : 0),
        index,
      );
    });

    groupDefinitions.forEach((group, index) => {
      const match = requirementMatchesCode(group, record.code);
      if (!match.matched) return;
      scoreCandidate(
        group.id,
        (match.exact ? 9_000 : 900) + (group.matchPriority ?? 0) + groupDepth(group, groupById) * 100,
        index,
      );
    });

    const matchedGroupIds = [...candidateScores.keys()].sort((left, right) => {
      const scoreDifference = (candidateScores.get(right) ?? 0) - (candidateScores.get(left) ?? 0);
      return scoreDifference || (candidateOrder.get(left) ?? 0) - (candidateOrder.get(right) ?? 0);
    });
    // A student's saved choice takes precedence over the inferred group and
    // can be corrected later. Only accept real groups whose rules allow the
    // course; the synthetic unmapped inbox is not an assignable group.
    const assignedGroupId = groupAssignments[courseGroupAssignmentKey(program.id, pathwayId, focusId, record.code)];
    const assignedGroup = assignedGroupId ? groupById.get(assignedGroupId) : undefined;
    const assignedCourseNumber = record.code.match(/^[A-Z]+(\d{3})[A-Z]?$/)?.[1];
    const assignedCourseLevel = assignedCourseNumber ? Math.floor(Number(assignedCourseNumber) / 100) * 100 : null;
    const assignedExplicitMatch = assignedGroup && requirementMatchesCode(assignedGroup, record.code).matched;
    const assignedOutsideLevelAllowed = !assignedGroup?.manualOutsideCourseLevels?.length
      || (assignedCourseLevel !== null && assignedGroup.manualOutsideCourseLevels.includes(assignedCourseLevel));
    const assignmentMatchesGroup = Boolean(!nonCreditCodes.has(record.code) && assignedGroup
      && allowedInGroup(assignedGroup.id, record.code) && (
      assignedExplicitMatch || (assignedGroup.allowManualOutsideCourses
        ? assignedOutsideLevelAllowed
        : (!assignedGroup.courseCodes?.length && !assignedGroup.coursePrefixes?.length))
    ));
    const manualGroupId = assignmentMatchesGroup
      && assignedGroupId !== "unmapped-courses"
      ? assignedGroupId
      : null;
    const groupIds = manualGroupId
      ? [manualGroupId, ...matchedGroupIds.filter((groupId) => groupId !== manualGroupId)]
      : matchedGroupIds;
    const primaryGroupId = groupIds[0] ?? null;
    const path: RequirementGroupDefinition[] = [];
    const seen = new Set<string>();
    let current = primaryGroupId ? groupById.get(primaryGroupId) : undefined;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current);
      current = current.parentId ? groupById.get(current.parentId) : undefined;
    }

    return {
      ...record,
      requirementIds,
      groupIds,
      primaryGroupId,
      groupPath: path,
    };
  });

  // Courses that cannot be placed in this selected curriculum remain visible
  // for review, but they must not make the degree-total credit meter look
  // complete. Programs with no group-level curriculum data retain the overall
  // credit-only calculation because there is no verified group map to apply.
  const acceptedCodesByExclusiveGroup = new Map<string, Set<string>>();
  groupDefinitions.filter((group) => group.exclusiveCourseGroups?.length).forEach((group) => {
    const groupRecords = detailedCourseProgress.filter((record) => record.primaryGroupId === group.id);
    const selectedRouteRecords = bestExclusiveCourseGroupRecords(group, groupRecords);
    acceptedCodesByExclusiveGroup.set(group.id, new Set(selectedRouteRecords.map((record) => record.code)));
  });
  const codesExcludedBySourceRules = new Set<string>();
  const recordStatusRank = { completed: 3, "in-progress": 2, planned: 1 };
  (program.courseCountLimits ?? []).forEach((limit) => {
    const limitedCodes = new Set(limit.courseCodes.map(normalizeCourseCode));
    const eligibleRecords = detailedCourseProgress.filter((record) => limitedCodes.has(record.code)
      && record.primaryGroupId !== null && !nonCreditCodes.has(record.code)
      && (!acceptedCodesByExclusiveGroup.has(record.primaryGroupId)
        || acceptedCodesByExclusiveGroup.get(record.primaryGroupId)?.has(record.code)));
    eligibleRecords.sort((left, right) => recordStatusRank[right.status] - recordStatusRank[left.status]);
    eligibleRecords.slice(Math.max(0, limit.maximumCourses)).forEach((record) => codesExcludedBySourceRules.add(record.code));
  });
  groupDefinitions.forEach((group) => {
    (group.courseCreditLimits ?? []).forEach((limit) => {
      const limitedCodes = new Set((limit.courseCodes ?? []).map(normalizeCourseCode));
      const limitedPrefixes = (limit.coursePrefixes ?? []).map(normalizeCourseCode);
      const eligibleRecords = detailedCourseProgress.filter((record) => record.primaryGroupId === group.id
        && !nonCreditCodes.has(record.code) && !codesExcludedBySourceRules.has(record.code)
        && (limitedCodes.has(record.code) || limitedPrefixes.some((prefix) => record.code.startsWith(prefix)))
        && (!acceptedCodesByExclusiveGroup.has(group.id) || acceptedCodesByExclusiveGroup.get(group.id)?.has(record.code)));
      eligibleRecords.sort((left, right) => recordStatusRank[right.status] - recordStatusRank[left.status]);
      let acceptedCredits = 0;
      eligibleRecords.forEach((record) => {
        if (acceptedCredits + record.credits <= Math.max(0, limit.maximumCredits)) acceptedCredits += record.credits;
        else codesExcludedBySourceRules.add(record.code);
      });
    });
  });
  groupDefinitions.forEach((group) => {
    (group.conditionalCourseExclusions ?? []).forEach((rule) => {
      const triggerCodes = new Set(rule.whenCourseCodes.map(normalizeCourseCode));
      const selectedCodes = acceptedCodesByExclusiveGroup.get(rule.whenGroupId);
      const triggered = detailedCourseProgress.some((record) => record.primaryGroupId === rule.whenGroupId
        && triggerCodes.has(record.code) && !nonCreditCodes.has(record.code)
        && !codesExcludedBySourceRules.has(record.code)
        && (!selectedCodes || selectedCodes.has(record.code)));
      if (!triggered) return;
      const excludedCodes = new Set(rule.excludeCourseCodes.map(normalizeCourseCode));
      detailedCourseProgress.filter((record) => record.primaryGroupId === group.id && excludedCodes.has(record.code))
        .forEach((record) => codesExcludedBySourceRules.add(record.code));
    });
  });
  const countedCourseProgress = (groupDefinitions.length
    ? detailedCourseProgress.filter((record) => record.primaryGroupId !== null
      && (!acceptedCodesByExclusiveGroup.has(record.primaryGroupId)
        || acceptedCodesByExclusiveGroup.get(record.primaryGroupId)?.has(record.code)))
    : detailedCourseProgress).filter((record) => !nonCreditCodes.has(record.code) && !codesExcludedBySourceRules.has(record.code));
  const countedCourseCodes = new Set(countedCourseProgress.map((record) => record.code));
  const creditsByStatus = (status: CourseProgressStatus) => countedCourseProgress
    .filter((record) => record.status === status)
    .reduce((sum, record) => sum + record.credits, 0);
  const completedCredits = creditsByStatus("completed");
  const inProgressCredits = creditsByStatus("in-progress");
  const plannedCredits = creditsByStatus("planned");
  const scheduledCredits = completedCredits + inProgressCredits + plannedCredits;

  const requirementDefinitions: RequirementDefinition[] = totalCredits === null
    ? sourceRequirements
    : [
      {
        id: "degree-total",
        nameTh: "หน่วยกิตรวมตลอดหลักสูตร",
        nameEn: "Total degree credits",
        type: "credits",
        requiredCredits: totalCredits,
      },
      ...sourceRequirements,
    ];

  const progressByCode = new Map(detailedCourseProgress.map((record) => [record.code, record]));
  const requirements = requirementDefinitions.map<RequirementProgress>((requirement) => {
    const codeSet = new Set((requirement.courseCodes || []).map(normalizeCourseCode));
    const prefixes = (requirement.coursePrefixes || []).map(normalizeCourseCode);
    const isDegreeTotal = requirement.id === "degree-total";
    const matches = bestExclusiveCourseGroupRecords(requirement, courseRecords.filter((record) => {
      if (isDegreeTotal) return countedCourseCodes.has(record.code);
      if (codesExcludedBySourceRules.has(record.code)) return false;
      if (!codeSet.has(record.code) && !prefixes.some((prefix) => record.code.startsWith(prefix))) return false;
      if (requirement.requiresGroupMatch === false) {
        if (!requirement.matchGroupIds?.length) return true;
        const matchedGroupId = progressByCode.get(record.code)?.primaryGroupId;
        if (!matchedGroupId || !requirement.matchGroupIds.includes(matchedGroupId)) return false;
        const acceptedCodes = acceptedCodesByExclusiveGroup.get(matchedGroupId);
        return !acceptedCodes || acceptedCodes.has(record.code);
      }
      const groupId = requirement.groupId ?? requirement.id;
      if (progressByCode.get(record.code)?.primaryGroupId !== groupId) return false;
      const acceptedRouteCodes = acceptedCodesByExclusiveGroup.get(groupId);
      return !acceptedRouteCodes || acceptedRouteCodes.has(record.code);
    }));
    const matchedCodes = new Set(matches.map((record) => record.code));

    const completed = matches.filter((record) => record.status === "completed").reduce((sum, record) => sum + record.credits, 0);
    const inProgress = matches.filter((record) => record.status === "in-progress").reduce((sum, record) => sum + record.credits, 0);
    const planned = matches.filter((record) => record.status === "planned").reduce((sum, record) => sum + record.credits, 0);
    const requiredCourses = requirement.requiredCourses ?? (requirement.type === "courses" ? requirement.courseCodes?.length : undefined);
    const status = statusFromCourseRecords(matches, requirement.requiredCredits, requiredCourses);

    return {
      ...requirement,
      status,
      completedCredits: completed,
      inProgressCredits: inProgress,
      plannedCredits: planned,
      matchedCourseCodes: [...matchedCodes],
      missingCourseCodes: (requirement.courseCodes || [])
        .map(normalizeCourseCode)
        .filter((code) => !matchedCodes.has(code)),
      courseStatusByCode: matches.reduce<Record<string, CourseProgressStatus>>((result, record) => {
        result[record.code] = record.status;
        return result;
      }, {}),
      satisfiedCourses: matches.length,
    };
  });

  const childrenByParent = new Map<string | null | undefined, RequirementGroupDefinition[]>();
  groupDefinitions.forEach((group) => {
    const siblings = childrenByParent.get(group.parentId ?? undefined) ?? [];
    siblings.push(group);
    childrenByParent.set(group.parentId ?? undefined, siblings);
  });
  const directCoursesByGroup = new Map<string, PlannedCourseProgress[]>();
  detailedCourseProgress.forEach((record) => {
    if (!record.primaryGroupId) return;
    const directCourses = directCoursesByGroup.get(record.primaryGroupId) ?? [];
    directCourses.push(record);
    directCoursesByGroup.set(record.primaryGroupId, directCourses);
  });

  const buildGroupProgress = (group: RequirementGroupDefinition): RequirementGroupProgress => {
    const coursesInGroup = directCoursesByGroup.get(group.id) ?? [];
    const childGroups = (childrenByParent.get(group.id) ?? []).map(buildGroupProgress);
    // A child can itself have a deeper subtree. Flatten it once more so a
    // parent total always reflects every descendant course, regardless of
    // how many headings the PDF uses.
    const flattenCourses = (children: RequirementGroupProgress[]): PlannedCourseProgress[] => children
      .flatMap((child) => [
        // A child may contain mutually exclusive choices. Its visible course
        // list keeps every option, but only courses accepted by that child's
        // selected route may contribute to an ancestor's totals.
        ...child.courses.filter((record) => child.matchedCourseCodes.includes(record.code)),
        ...flattenCourses(child.childGroups),
      ]);
    const allCourses = [...coursesInGroup, ...flattenCourses(childGroups)]
      .filter((record) => !codesExcludedBySourceRules.has(record.code));
    const metricCourses = bestExclusiveCourseGroupRecords(group, allCourses);
    const uniqueCodes = [...new Set(metricCourses.map((record) => record.code))];
    const completedCreditsInGroup = metricCourses
      .filter((record) => record.status === "completed")
      .reduce((sum, record) => sum + record.credits, 0);
    const inProgressCreditsInGroup = metricCourses
      .filter((record) => record.status === "in-progress")
      .reduce((sum, record) => sum + record.credits, 0);
    const plannedCreditsInGroup = metricCourses
      .filter((record) => record.status === "planned")
      .reduce((sum, record) => sum + record.credits, 0);
    const requiredCourseThreshold = group.requiredCourses ?? (group.requiredCredits ? undefined : group.courseCodes?.length);

    return {
      ...group,
      status: statusFromCourseRecords(metricCourses, group.requiredCredits, requiredCourseThreshold),
      completedCredits: completedCreditsInGroup,
      inProgressCredits: inProgressCreditsInGroup,
      plannedCredits: plannedCreditsInGroup,
      matchedCourseCodes: uniqueCodes,
      courses: coursesInGroup,
      childGroups,
    };
  };

  const courseGroups = (childrenByParent.get(undefined) ?? [])
    .filter((group) => !group.parentId || !groupById.has(group.parentId))
    .map(buildGroupProgress);
  const unmatchedCourses = detailedCourseProgress.filter((record) => !record.primaryGroupId);
  if (unmatchedCourses.length) {
    courseGroups.push({
      id: "unmapped-courses",
      nameTh: "รายวิชาในแผนที่ยังไม่จับคู่กับกลุ่มหลักสูตร",
      nameEn: "Courses not mapped to a curriculum group",
      status: statusFromCourseRecords(unmatchedCourses),
      completedCredits: unmatchedCourses.filter((record) => record.status === "completed").reduce((sum, record) => sum + record.credits, 0),
      inProgressCredits: unmatchedCourses.filter((record) => record.status === "in-progress").reduce((sum, record) => sum + record.credits, 0),
      plannedCredits: unmatchedCourses.filter((record) => record.status === "planned").reduce((sum, record) => sum + record.credits, 0),
      matchedCourseCodes: unmatchedCourses.map((record) => record.code),
      courses: unmatchedCourses,
      childGroups: [],
    });
  }

  return {
    totalCredits,
    completedCredits,
    inProgressCredits,
    plannedCredits,
    remainingCredits: totalCredits === null ? null : Math.max(totalCredits - scheduledCredits, 0),
    completionPercentage: totalCredits === null
      ? null
      : Math.min(Math.round((completedCredits / totalCredits) * 100), 100),
    requirements,
    completedRequirements: requirements.filter((requirement) => requirement.status === "completed"),
    outstandingRequirements: requirements.filter((requirement) => requirement.status !== "completed"),
    courseProgress: detailedCourseProgress,
    courseGroups,
  };
}

export function findCurriculumPathway(program: CurriculumProgram | null, pathwayId: string | null) {
  return program?.pathways.find((pathway) => pathway.id === pathwayId) ?? null;
}

export function isStudyYear(value: unknown): value is StudyYear {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function isStudyTerm(value: unknown): value is StudyTerm {
  return value === 1 || value === 2 || value === 3;
}
