import type { Language } from "./types";

const CAMPUS_IDS = [1, 2, 3, 4] as const;

export type CampusId = (typeof CAMPUS_IDS)[number];

export type CampusFilter = CampusId | "all";

export const RANGSIT_CAMPUS_ID: CampusId = 2;

export const CAMPUSES: { id: CampusId; th: string; en: string }[] = [
  { id: 1, th: "ศูนย์ท่าพระจันทร์", en: "Tha Prachan Campus" },
  { id: 2, th: "ศูนย์รังสิต", en: "Rangsit Campus" },
  { id: 3, th: "ศูนย์ลำปาง", en: "Lampang Campus" },
  { id: 4, th: "ศูนย์พัทยา", en: "Pattaya Campus" },
];

export function parseCampusId(value: unknown): CampusId | null {
  const id = Number(value);
  return CAMPUS_IDS.some((campusId) => campusId === id) ? id as CampusId : null;
}

export function campusLabel(id: CampusId, language: Language) {
  const campus = CAMPUSES.find((item) => item.id === id);
  if (!campus) return "";
  return language === "th" ? campus.th : campus.en;
}
