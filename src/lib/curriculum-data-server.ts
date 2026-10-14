import "server-only";

import { CURRICULUM_FACULTIES, CURRICULUM_PROGRAMS } from "./curriculum";
import type { CurriculumFocus, CurriculumPathway, CurriculumProgram } from "./curriculum";
import type { CurriculumCatalog } from "./curriculum-data";

function focusSummary(focus: CurriculumFocus): CurriculumFocus {
  return {
    id: focus.id,
    nameTh: focus.nameTh,
    nameEn: focus.nameEn,
    kind: focus.kind,
    descriptionTh: focus.descriptionTh,
    descriptionEn: focus.descriptionEn,
    totalCredits: focus.totalCredits,
  };
}

function pathwaySummary(pathway: CurriculumPathway): CurriculumPathway {
  return {
    id: pathway.id,
    nameTh: pathway.nameTh,
    nameEn: pathway.nameEn,
    totalCredits: pathway.totalCredits,
    focusOptions: pathway.focusOptions?.map(focusSummary),
  };
}

function programSummary(program: CurriculumProgram): CurriculumProgram {
  return {
    id: program.id,
    facultyId: program.facultyId,
    nameTh: program.nameTh,
    nameEn: program.nameEn,
    sourceLanguage: program.sourceLanguage,
    sourceUrl: program.sourceUrl,
    curriculumYear: program.curriculumYear,
    totalCredits: program.totalCredits,
    dataStatus: program.dataStatus,
    sourceDocument: program.sourceDocument,
    requirements: [],
    pathways: program.pathways.map(pathwaySummary),
    focusOptions: program.focusOptions?.map(focusSummary),
  };
}

// Only names and profile choices are needed to populate the account selectors.
// Complete course lists and requirement rules are served one program at a time.
export const publicCurriculumCatalog: CurriculumCatalog = {
  faculties: CURRICULUM_FACULTIES,
  programs: CURRICULUM_PROGRAMS.map(programSummary),
};

export const publicCurriculumPrograms = new Map(CURRICULUM_PROGRAMS.map((program) => [program.id, program]));

export const curriculumCacheHeaders = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "CDN-Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
};
