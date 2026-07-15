import type { PlannedCourse } from "./types";

export const SEED_PREFIX = "TUCC1.";
export const MAX_SEED_LENGTH = 24_000;
export const MAX_SEED_COURSES = 84;

export type ScheduleSeedErrorCode = "invalid" | "unsupported" | "too-large" | "too-many-courses";

export class ScheduleSeedError extends Error {
  constructor(public readonly code: ScheduleSeedErrorCode, message: string) {
    super(message);
    this.name = "ScheduleSeedError";
  }
}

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
  if (courses.length > MAX_SEED_COURSES) {
    throw new ScheduleSeedError("too-many-courses", "A seed cannot contain more than 84 courses.");
  }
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

  const seed = `${SEED_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
  if (seed.length > MAX_SEED_LENGTH) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  return seed;
}

export function readScheduleSeed(rawSeed: string): SeedCourseReference[] {
  const seed = rawSeed.trim();
  if (seed.length > MAX_SEED_LENGTH) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  if (!seed.startsWith(SEED_PREFIX)) {
    if (/^TUCC\d+\./i.test(seed)) {
      throw new ScheduleSeedError("unsupported", "This TU Class Check seed version is not supported.");
    }
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed.");
  }
  const encodedPayload = seed.slice(SEED_PREFIX.length);
  if (!encodedPayload || !/^[A-Za-z0-9_-]+$/.test(encodedPayload)) {
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(encodedPayload));
  } catch {
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed.");
  }

  if (
    typeof parsed !== "object"
    || parsed === null
    || (parsed as Partial<SeedPayload>).version !== 1
    || !Array.isArray((parsed as Partial<SeedPayload>).courses)
  ) {
    throw new ScheduleSeedError("unsupported", "Unsupported TU Class Check seed.");
  }
  if ((parsed as SeedPayload).courses.length > MAX_SEED_COURSES) {
    throw new ScheduleSeedError("too-many-courses", "A seed cannot contain more than 84 courses.");
  }

  return (parsed as SeedPayload).courses.map((entry) => {
    if (
      !Array.isArray(entry)
      || entry.length !== 7
      || typeof entry[0] !== "string"
      || typeof entry[1] !== "string"
      || typeof entry[4] !== "string"
      || entry[0].length > 64
      || !Number.isInteger(entry[2])
      || entry[2] <= 0
      || entry[2] > 9_999
      || ![1, 2, 3].includes(entry[3])
      || ![1, 2, 3, 4].includes(entry[5])
      || ![1, 2, 3].includes(entry[6])
    ) {
      throw new ScheduleSeedError("invalid", "This seed contains invalid course data.");
    }

    const code = entry[1].trim().toUpperCase();
    const section = entry[4].trim().toUpperCase();
    if (!/^[A-Z0-9]{2,16}$/.test(code) || !/^[A-Z0-9]{1,16}$/.test(section)) {
      throw new ScheduleSeedError("invalid", "This seed contains invalid course data.");
    }

    return {
      id: entry[0],
      code,
      academicYear: entry[2],
      semester: entry[3],
      section,
      planYear: entry[5] as PlannedCourse["planYear"],
      planTerm: entry[6] as PlannedCourse["planTerm"],
    };
  });
}

export function readScheduleSeedFromFragment(fragment: string) {
  const rawFragment = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  if (rawFragment.length > MAX_SEED_LENGTH * 3) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  let seed: string;
  try {
    seed = decodeURIComponent(rawFragment);
  } catch {
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed link.");
  }
  return { seed, references: readScheduleSeed(seed) };
}

export function createScheduleShareUrl(origin: string, seed: string) {
  readScheduleSeed(seed);
  let normalizedOrigin: string;
  try {
    normalizedOrigin = new URL(origin).origin;
  } catch {
    throw new ScheduleSeedError("invalid", "A valid application origin is required.");
  }
  return `${normalizedOrigin}/import#${seed.trim()}`;
}
