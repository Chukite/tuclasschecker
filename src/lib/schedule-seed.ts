import type { PlannedCourse } from "./types";

const SEED_PREFIX = "TUCC1.";
const MAX_SEED_LENGTH = 24_000;
const MAX_COURSES = 84;

export type SeedCourseReference = {
  id: string;
  code: string;
  academicYear: number;
  semester: number;
  section: string;
  planYear: PlannedCourse["planYear"];
  planTerm: PlannedCourse["planTerm"];
};

type SeedPayload = {
  version: 1;
  courses: Array<[string, string, number, number, string, number, number]>;
};

function toBase64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function createScheduleSeed(courses: PlannedCourse[]) {
  const payload: SeedPayload = {
    version: 1,
    courses: courses.map((course) => [
      course.id,
      course.code,
      course.academicYear,
      course.semester,
      course.section,
      course.planYear,
      course.planTerm,
    ]),
  };

  return `${SEED_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export function readScheduleSeed(rawSeed: string): SeedCourseReference[] {
  const seed = rawSeed.trim();
  if (!seed.startsWith(SEED_PREFIX) || seed.length > MAX_SEED_LENGTH) {
    throw new Error("Invalid TU Class Check seed.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(seed.slice(SEED_PREFIX.length)));
  } catch {
    throw new Error("Invalid TU Class Check seed.");
  }

  if (
    typeof parsed !== "object"
    || parsed === null
    || (parsed as Partial<SeedPayload>).version !== 1
    || !Array.isArray((parsed as Partial<SeedPayload>).courses)
    || (parsed as SeedPayload).courses.length > MAX_COURSES
  ) {
    throw new Error("Unsupported TU Class Check seed.");
  }

  return (parsed as SeedPayload).courses.map((entry) => {
    if (
      !Array.isArray(entry)
      || entry.length !== 7
      || typeof entry[0] !== "string"
      || typeof entry[1] !== "string"
      || typeof entry[4] !== "string"
      || ![1, 2, 3, 4].includes(Number(entry[5]))
      || ![1, 2, 3].includes(Number(entry[6]))
    ) {
      throw new Error("This seed contains invalid course data.");
    }

    return {
      id: entry[0].slice(0, 64),
      code: entry[1].trim().toUpperCase().slice(0, 16),
      academicYear: Number(entry[2]),
      semester: Number(entry[3]),
      section: entry[4].trim().toUpperCase().slice(0, 16),
      planYear: Number(entry[5]) as PlannedCourse["planYear"],
      planTerm: Number(entry[6]) as PlannedCourse["planTerm"],
    };
  }).filter((course) => (
    course.code.length >= 2
    && Number.isInteger(course.academicYear)
    && [1, 2, 3].includes(course.semester)
  ));
}
