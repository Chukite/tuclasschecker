import type { CurriculumProgram } from "./curriculum";
import type { CurriculumCatalog } from "./curriculum-data";

let catalogRequest: Promise<CurriculumCatalog> | undefined;
const programRequests = new Map<string, Promise<CurriculumProgram | null>>();

async function readCurriculum<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Unable to load curriculum data");
  return response.json() as Promise<T>;
}

export function loadCurriculumCatalog(): Promise<CurriculumCatalog> {
  catalogRequest ??= readCurriculum<CurriculumCatalog>("/api/curriculum").catch((error: unknown) => {
    catalogRequest = undefined;
    throw error;
  });
  return catalogRequest;
}

export function loadCurriculumProgram(programId: string): Promise<CurriculumProgram | null> {
  const cached = programRequests.get(programId);
  if (cached) return cached;
  const request = fetch(`/api/curriculum/${encodeURIComponent(programId)}`)
    .then((response): Promise<CurriculumProgram> | null => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Unable to load curriculum data");
      return response.json() as Promise<CurriculumProgram>;
    })
    .catch((error: unknown) => {
      programRequests.delete(programId);
      throw error;
    });
  programRequests.set(programId, request);
  return request;
}
