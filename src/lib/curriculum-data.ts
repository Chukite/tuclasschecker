import type { CurriculumFaculty, CurriculumProgram } from "./curriculum";

export type CurriculumCatalog = {
  faculties: CurriculumFaculty[];
  programs: CurriculumProgram[];
};
