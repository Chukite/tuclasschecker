import { MAX_STUDY_PLAN_YEARS, type ExemptedCourse, type PlannedCourse } from "./types";
import { deflateSync, inflateSync } from "fflate";

export const SEED_PREFIX = "TUCC3.";
export const EXEMPTED_SEED_PREFIX = "TUCC4.";
export const COMPACT_SEED_PREFIX = "TUCC2.";
export const LEGACY_SEED_PREFIX = "TUCC1.";
export const MAX_SEED_LENGTH = 24_000;
export const MAX_SEED_COURSES = 84;
export const MAX_SEED_PAYLOAD_BYTES = MAX_SEED_COURSES * 256;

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

export type SeedExemptedCourseReference = Pick<ExemptedCourse, "id" | "code" | "academicYear" | "semester" | "section">;

type LegacySeedPayload = {
  version: 1;
  courses: Array<[string, string, number, number, string, number, number]>;
};

type ExemptedSeedPayload = {
  version: 4;
  courses: LegacySeedPayload["courses"];
  exemptedCourses: Array<[string, string, number, number, string]>;
};

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return bytes;
}

function invalidCourse(): never {
  throw new ScheduleSeedError("invalid", "This seed contains invalid course data.");
}

function requireCourseCount(count: number) {
  if (count > MAX_SEED_COURSES) {
    throw new ScheduleSeedError("too-many-courses", "A seed cannot contain more than 84 courses.");
  }
}

function readCourseEntry(entry: unknown): SeedCourseReference {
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
    || !Number.isInteger(entry[5])
    || entry[5] < 1
    || entry[5] > MAX_STUDY_PLAN_YEARS
    || ![1, 2, 3].includes(entry[6])
  ) {
    invalidCourse();
  }

  const code = entry[1].trim().toUpperCase();
  const section = entry[4].trim().toUpperCase();
  if (!/^[A-Z0-9]{2,16}$/.test(code) || !/^[A-Z0-9]{1,16}$/.test(section)) invalidCourse();

  return {
    id: entry[0],
    code,
    academicYear: entry[2],
    semester: entry[3],
    section,
    planYear: entry[5] as PlannedCourse["planYear"],
    planTerm: entry[6] as PlannedCourse["planTerm"],
  };
}

function readExemptedCourseEntry(entry: unknown): SeedExemptedCourseReference {
  if (
    !Array.isArray(entry)
    || entry.length !== 5
    || typeof entry[0] !== "string"
    || typeof entry[1] !== "string"
    || typeof entry[4] !== "string"
    || entry[0].length > 64
    || !Number.isInteger(entry[2])
    || entry[2] <= 0
    || entry[2] > 9_999
    || ![1, 2, 3].includes(entry[3])
  ) {
    invalidCourse();
  }

  const code = entry[1].trim().toUpperCase();
  const section = entry[4].trim().toUpperCase();
  if (!/^[A-Z0-9]{2,16}$/.test(code) || !/^[A-Z0-9]{1,16}$/.test(section)) invalidCourse();

  return { id: entry[0], code, academicYear: entry[2], semester: entry[3], section };
}

function courseEntry(course: SeedCourseReference): LegacySeedPayload["courses"][number] {
  return [course.id, course.code, course.academicYear, course.semester, course.section, course.planYear, course.planTerm];
}

function exemptedCourseEntry(course: SeedExemptedCourseReference): ExemptedSeedPayload["exemptedCourses"][number] {
  return [course.id, course.code, course.academicYear, course.semester, course.section];
}

// TUCC2 stores a course count followed by each course's year (two bytes),
// semester/plan position (one byte), and three length-prefixed UTF-8 strings.
// This avoids JSON overhead while retaining every reference used by TUCC1.
function encodeCompactCourses(courses: SeedCourseReference[]) {
  const bytes: number[] = [courses.length];
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  for (const course of courses) {
    bytes.push(course.academicYear >> 8, course.academicYear & 255);
    // Blocks of four years keep the original TUCC2 positions byte-compatible.
    const yearBlock = Math.floor((course.planYear - 1) / 4);
    const yearInBlock = (course.planYear - 1) % 4;
    bytes.push(yearBlock * 36 + (course.semester - 1) * 12 + yearInBlock * 3 + course.planTerm - 1);
    for (const value of [course.id, course.code, course.section]) {
      const encoded = encoder.encode(value);
      // Reject invalid UTF-16 rather than silently changing a course ID.
      if (decoder.decode(encoded) !== value || encoded.length > 255) invalidCourse();
      bytes.push(encoded.length, ...encoded);
    }
  }
  return Uint8Array.from(bytes);
}

function readCompactCourses(bytes: Uint8Array): SeedCourseReference[] {
  let offset = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function readByte() {
    if (offset >= bytes.length) invalidCourse();
    return bytes[offset++];
  }
  function readText() {
    const length = readByte();
    if (offset + length > bytes.length) invalidCourse();
    const value = decoder.decode(bytes.subarray(offset, offset + length));
    offset += length;
    return value;
  }

  const count = readByte();
  requireCourseCount(count);
  const courses = Array.from({ length: count }, () => {
    const academicYear = readByte() * 256 + readByte();
    const position = readByte();
    if (position >= Math.ceil(MAX_STUDY_PLAN_YEARS / 4) * 36) invalidCourse();
    const id = readText();
    const code = readText();
    const section = readText();
    return readCourseEntry([
      id, code, academicYear, Math.floor((position % 36) / 12) + 1, section,
      Math.floor(position / 36) * 4 + Math.floor((position % 12) / 3) + 1, (position % 3) + 1,
    ]);
  });
  if (offset !== bytes.length) invalidCourse();
  return courses;
}

function readLegacyCourses(bytes: Uint8Array): SeedCourseReference[] {
  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (
    typeof parsed !== "object"
    || parsed === null
    || (parsed as Partial<LegacySeedPayload>).version !== 1
    || !Array.isArray((parsed as Partial<LegacySeedPayload>).courses)
  ) {
    throw new ScheduleSeedError("unsupported", "Unsupported TU Class Check seed.");
  }
  const courses = (parsed as LegacySeedPayload).courses;
  requireCourseCount(courses.length);
  return courses.map(readCourseEntry);
}

function checksum(bytes: Uint8Array) {
  let crc = 0xffff_ffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb8_8320);
  }
  return (crc ^ 0xffff_ffff) >>> 0;
}

function encodeExemptedEnvelope(raw: Uint8Array) {
  if (raw.length > MAX_SEED_PAYLOAD_BYTES) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  const compressed = deflateSync(raw, { level: 9 });
  const useCompression = compressed.length < raw.length;
  const body = useCompression ? compressed : raw;
  const envelope = new Uint8Array(body.length + 6);
  envelope[0] = (raw.length >> 8) | (useCompression ? 128 : 0);
  envelope[1] = raw.length & 255;
  envelope.set(body, 2);
  const crc = checksum(envelope.subarray(0, -4));
  for (let index = 0; index < 4; index += 1) envelope[envelope.length - 4 + index] = (crc >>> (24 - index * 8)) & 255;
  return envelope;
}

function readExemptedEnvelope(envelope: Uint8Array) {
  if (envelope.length < 8) invalidCourse();
  const rawLength = ((envelope[0] & 127) << 8) | envelope[1];
  if (rawLength > MAX_SEED_PAYLOAD_BYTES) throw new ScheduleSeedError("too-large", "This seed is too large.");
  if (rawLength < 2) invalidCourse();
  const checksumOffset = envelope.length - 4;
  const expectedChecksum = ((envelope[checksumOffset] << 24) | (envelope[checksumOffset + 1] << 16) | (envelope[checksumOffset + 2] << 8) | envelope[checksumOffset + 3]) >>> 0;
  if (checksum(envelope.subarray(0, checksumOffset)) !== expectedChecksum) invalidCourse();
  const body = envelope.subarray(2, checksumOffset);
  const raw = envelope[0] & 128 ? inflateSync(body, { out: new Uint8Array(rawLength + 1) }) : body;
  if (raw.length !== rawLength) invalidCourse();
  return raw;
}

function encodeExemptedSeedPayload(
  references: SeedCourseReference[],
  exemptedReferences: SeedExemptedCourseReference[],
) {
  const allReferences = [...references, ...exemptedReferences];
  const terms = Array.from(new Map(
    allReferences.map((course) => [`${course.academicYear}:${course.semester}`, {
      year: course.academicYear,
      semester: course.semester,
    }]),
  ).values());
  const termIndices = new Map(terms.map((term, index) => [`${term.year}:${term.semester}`, index]));
  const bytes: number[] = [references.length, exemptedReferences.length, terms.length];
  for (const term of terms) bytes.push(term.year >> 8, term.year & 255, term.semester);

  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function writeText(value: string) {
    const encoded = encoder.encode(value);
    if (encoded.length > 192 || decoder.decode(encoded) !== value) invalidCourse();
    bytes.push(encoded.length, ...encoded);
  }
  function writeId(id: string) {
    if (/^tu_[a-f0-9]{32}$/.test(id)) {
      bytes.push(193);
      for (let index = 3; index < id.length; index += 2) bytes.push(parseInt(id.slice(index, index + 2), 16));
    } else if (/^(?:[a-f0-9]{2}){8,32}$/.test(id)) {
      bytes.push(194, id.length);
      for (let index = 0; index < id.length; index += 2) bytes.push(parseInt(id.slice(index, index + 2), 16));
    } else if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) {
      bytes.push(195);
      const hex = id.replace(/-/g, "");
      for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
    } else {
      writeText(id);
    }
  }
  function writeSection(section: string) {
    if (/^\d+$/.test(section)) {
      bytes.push(128 | section.length);
      for (let index = 0; index < section.length; index += 2) {
        bytes.push((Number(section[index]) << 4) | (index + 1 < section.length ? Number(section[index + 1]) : 15));
      }
    } else {
      writeText(section);
    }
  }
  function writeTermIndex(course: Pick<SeedCourseReference, "academicYear" | "semester">) {
    const index = termIndices.get(`${course.academicYear}:${course.semester}`);
    if (index === undefined) invalidCourse();
    bytes.push(index);
  }

  for (const course of references) {
    writeTermIndex(course);
    bytes.push((course.planYear - 1) * 3 + course.planTerm - 1);
    writeId(course.id);
    writeText(course.code);
    writeSection(course.section);
  }
  for (const course of exemptedReferences) {
    writeTermIndex(course);
    writeId(course.id);
    writeText(course.code);
    writeSection(course.section);
  }
  return encodeExemptedEnvelope(Uint8Array.from(bytes));
}

function readExemptedSeedPayload(envelope: Uint8Array) {
  const raw = readExemptedEnvelope(envelope);
  // Read the original compressed JSON form so TUCC4 links created before the
  // compact binary format was introduced remain valid.
  if (raw[0] !== 0x7b) return readCompactExemptedSeedPayload(raw);
  const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw));
  if (
    typeof parsed !== "object"
    || parsed === null
    || (parsed as Partial<ExemptedSeedPayload>).version !== 4
    || !Array.isArray((parsed as Partial<ExemptedSeedPayload>).courses)
    || !Array.isArray((parsed as Partial<ExemptedSeedPayload>).exemptedCourses)
  ) {
    throw new ScheduleSeedError("unsupported", "Unsupported TU Class Check seed.");
  }

  const payload = parsed as ExemptedSeedPayload;
  requireCourseCount(payload.courses.length + payload.exemptedCourses.length);
  const references = payload.courses.map(readCourseEntry);
  const exemptedReferences = payload.exemptedCourses.map(readExemptedCourseEntry);
  const plannedCodes = new Set(references.map((course) => course.code));
  const exemptedCodes = new Set<string>();
  for (const course of exemptedReferences) {
    if (plannedCodes.has(course.code) || exemptedCodes.has(course.code)) invalidCourse();
    exemptedCodes.add(course.code);
  }
  return { references, exemptedReferences };
}

function readCompactExemptedSeedPayload(bytes: Uint8Array) {
  let offset = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function readBytes(length: number) {
    if (offset + length > bytes.length) invalidCourse();
    const value = bytes.subarray(offset, offset + length);
    offset += length;
    return value;
  }
  function readByte() { return readBytes(1)[0]; }
  function readText(length = readByte()) { return decoder.decode(readBytes(length)); }
  function readHex(length: number) {
    return Array.from(readBytes(length), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  function readId() {
    const kind = readByte();
    if (kind <= 192) return readText(kind);
    if (kind === 193) return `tu_${readHex(16)}`;
    if (kind === 194) {
      const length = readByte();
      if (length < 16 || length > 64 || length % 2 !== 0) invalidCourse();
      return readHex(length / 2);
    }
    if (kind === 195) {
      const hex = readHex(16);
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
    return invalidCourse();
  }
  function readSection() {
    const kind = readByte();
    if (kind < 128) return readText(kind);
    const length = kind & 127;
    if (length < 1 || length > 16) invalidCourse();
    let section = "";
    for (let index = 0; index < length; index += 2) {
      const digits = readByte();
      const high = digits >> 4;
      const low = digits & 15;
      if (high > 9 || (index + 1 < length ? low > 9 : low !== 15)) invalidCourse();
      section += String(high);
      if (index + 1 < length) section += String(low);
    }
    return section;
  }

  const plannedCount = readByte();
  const exemptedCount = readByte();
  requireCourseCount(plannedCount + exemptedCount);
  const termCount = readByte();
  if (termCount > plannedCount + exemptedCount) invalidCourse();
  const terms = Array.from({ length: termCount }, () => {
    const year = readByte() * 256 + readByte();
    const semester = readByte();
    if (year < 1 || year > 9_999 || semester < 1 || semester > 3) invalidCourse();
    return { year, semester };
  });
  function readTerm() {
    const term = terms[readByte()];
    if (!term) invalidCourse();
    return term;
  }

  const references = Array.from({ length: plannedCount }, () => {
    const term = readTerm();
    const position = readByte();
    const id = readId();
    const code = readText();
    const section = readSection();
    return readCourseEntry([
      id,
      code,
      term.year,
      term.semester,
      section,
      Math.floor(position / 3) + 1,
      (position % 3) + 1,
    ]);
  });
  const exemptedReferences = Array.from({ length: exemptedCount }, () => {
    const term = readTerm();
    const id = readId();
    const code = readText();
    const section = readSection();
    return readExemptedCourseEntry([id, code, term.year, term.semester, section]);
  });
  if (offset !== bytes.length) invalidCourse();

  const plannedCodes = new Set(references.map((course) => course.code));
  const exemptedCodes = new Set<string>();
  for (const course of exemptedReferences) {
    if (plannedCodes.has(course.code) || exemptedCodes.has(course.code)) invalidCourse();
    exemptedCodes.add(course.code);
  }
  return { references, exemptedReferences };
}

// TUCC3 shares academic terms, packs common hexadecimal IDs and numeric
// sections losslessly, and uses DEFLATE only when it saves bytes. The envelope
// stores the decoded length (15 bits), a compression flag, and a CRC32 of the
// header/body so incomplete or damaged codes fail before course lookup.
function encodeOptimizedCourses(courses: SeedCourseReference[]) {
  const terms = Array.from(new Set(courses.map((course) => `${course.academicYear}:${course.semester}`)));
  const termIndices = new Map(terms.map((term, index) => [term, index]));
  const bytes: number[] = [courses.length, terms.length];
  for (const term of terms) {
    const [year, semester] = term.split(":").map(Number);
    bytes.push(year >> 8, year & 255, semester);
  }
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function writeText(value: string) {
    const encoded = encoder.encode(value);
    if (encoded.length > 192 || decoder.decode(encoded) !== value) invalidCourse();
    bytes.push(encoded.length, ...encoded);
  }
  function writeHex(value: string) {
    for (let index = 0; index < value.length; index += 2) bytes.push(parseInt(value.slice(index, index + 2), 16));
  }
  for (const course of courses) {
    bytes.push(termIndices.get(`${course.academicYear}:${course.semester}`)!, (course.planYear - 1) * 3 + course.planTerm - 1);
    if (/^tu_[a-f0-9]{32}$/.test(course.id)) {
      bytes.push(193);
      writeHex(course.id.slice(3));
    } else if (/^(?:[a-f0-9]{2}){8,32}$/.test(course.id)) {
      bytes.push(194, course.id.length);
      writeHex(course.id);
    } else if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(course.id)) {
      bytes.push(195);
      writeHex(course.id.replace(/-/g, ""));
    } else {
      writeText(course.id);
    }
    writeText(course.code);
    if (/^\d+$/.test(course.section)) {
      bytes.push(128 | course.section.length);
      for (let index = 0; index < course.section.length; index += 2) {
        bytes.push((Number(course.section[index]) << 4) | (index + 1 < course.section.length ? Number(course.section[index + 1]) : 15));
      }
    } else {
      writeText(course.section);
    }
  }

  const raw = Uint8Array.from(bytes);
  const compressed = deflateSync(raw, { level: 9 });
  const useCompression = compressed.length < raw.length;
  const body = useCompression ? compressed : raw;
  const envelope = new Uint8Array(body.length + 6);
  envelope[0] = (raw.length >> 8) | (useCompression ? 128 : 0);
  envelope[1] = raw.length & 255;
  envelope.set(body, 2);
  const crc = checksum(envelope.subarray(0, -4));
  for (let index = 0; index < 4; index += 1) envelope[envelope.length - 4 + index] = (crc >>> (24 - index * 8)) & 255;
  return envelope;
}

function readOptimizedCourses(envelope: Uint8Array): SeedCourseReference[] {
  if (envelope.length < 8) invalidCourse();
  const rawLength = ((envelope[0] & 127) << 8) | envelope[1];
  if (rawLength > MAX_SEED_PAYLOAD_BYTES) throw new ScheduleSeedError("too-large", "This seed is too large.");
  if (rawLength < 2) invalidCourse();
  const checksumOffset = envelope.length - 4;
  const expectedChecksum = ((envelope[checksumOffset] << 24) | (envelope[checksumOffset + 1] << 16) | (envelope[checksumOffset + 2] << 8) | envelope[checksumOffset + 3]) >>> 0;
  if (checksum(envelope.subarray(0, checksumOffset)) !== expectedChecksum) invalidCourse();
  const body = envelope.subarray(2, checksumOffset);
  // An extra byte detects an understated length; the fixed buffer also bounds
  // memory when a small compressed input tries to expand beyond the seed limit.
  const bytes = envelope[0] & 128 ? inflateSync(body, { out: new Uint8Array(rawLength + 1) }) : body;
  if (bytes.length !== rawLength) invalidCourse();

  let offset = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function readBytes(length: number) {
    if (offset + length > bytes.length) invalidCourse();
    const value = bytes.subarray(offset, offset + length);
    offset += length;
    return value;
  }
  function readByte() { return readBytes(1)[0]; }
  function readText(length = readByte()) { return decoder.decode(readBytes(length)); }
  function readHex(length: number) {
    return Array.from(readBytes(length), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  function readId() {
    const kind = readByte();
    if (kind <= 192) return readText(kind);
    if (kind === 193) return `tu_${readHex(16)}`;
    if (kind === 194) {
      const length = readByte();
      if (length < 16 || length > 64 || length % 2 !== 0) invalidCourse();
      return readHex(length / 2);
    }
    if (kind === 195) {
      const hex = readHex(16);
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
    return invalidCourse();
  }
  function readSection() {
    const kind = readByte();
    if (kind < 128) return readText(kind);
    const length = kind & 127;
    if (length < 1 || length > 16) invalidCourse();
    let section = "";
    for (let index = 0; index < length; index += 2) {
      const digits = readByte();
      const high = digits >> 4;
      const low = digits & 15;
      if (high > 9 || (index + 1 < length ? low > 9 : low !== 15)) invalidCourse();
      section += String(high);
      if (index + 1 < length) section += String(low);
    }
    return section;
  }

  const count = readByte();
  requireCourseCount(count);
  const termCount = readByte();
  if (termCount > count) invalidCourse();
  const terms = Array.from({ length: termCount }, () => {
    const year = readByte() * 256 + readByte();
    const semester = readByte();
    if (year < 1 || year > 9_999 || semester < 1 || semester > 3) invalidCourse();
    return { year, semester };
  });
  const courses = Array.from({ length: count }, () => {
    const term = terms[readByte()];
    if (!term) invalidCourse();
    const position = readByte();
    const id = readId();
    const code = readText();
    const section = readSection();
    return readCourseEntry([id, code, term.year, term.semester, section, Math.floor(position / 3) + 1, position % 3 + 1]);
  });
  if (offset !== bytes.length) invalidCourse();
  return courses;
}

export function createScheduleSeed(
  courses: PlannedCourse[],
  options: { exemptedCourses?: ExemptedCourse[]; version?: 1 | 2 | 3 | 4 } = {},
) {
  const references = courses.map((course) => readCourseEntry(courseEntry(course)));
  const plannedCodes = new Set(references.map((course) => course.code));
  const uniqueExemptedCourses = Array.from(new Map(
    (options.exemptedCourses ?? []).map((course) => [course.code, course]),
  ).values());
  const exemptedReferences = uniqueExemptedCourses
    .filter((course) => !plannedCodes.has(course.code.trim().toUpperCase()))
    .map((course) => readExemptedCourseEntry(exemptedCourseEntry(course)));
  requireCourseCount(references.length + exemptedReferences.length);
  let seed: string;
  if (exemptedReferences.length > 0 && options.version !== undefined && options.version !== 4) {
    throw new ScheduleSeedError("unsupported", "Exempted courses require a TUCC4 seed.");
  }
  if (options.version === 4 || exemptedReferences.length > 0) {
    seed = `${EXEMPTED_SEED_PREFIX}${toBase64Url(encodeExemptedSeedPayload(references, exemptedReferences))}`;
  } else if (options.version === 1) {
    const bytes = new TextEncoder().encode(JSON.stringify({ version: 1, courses: references.map(courseEntry) } satisfies LegacySeedPayload));
    seed = `${LEGACY_SEED_PREFIX}${toBase64Url(bytes)}`;
  } else if (options.version === 2) {
    seed = `${COMPACT_SEED_PREFIX}${toBase64Url(encodeCompactCourses(references))}`;
  } else {
    const optimized = `${SEED_PREFIX}${toBase64Url(encodeOptimizedCourses(references))}`;
    if (options.version === 3) {
      seed = optimized;
    } else {
      const compact = `${COMPACT_SEED_PREFIX}${toBase64Url(encodeCompactCourses(references))}`;
      seed = optimized.length < compact.length ? optimized : compact;
    }
  }
  if (seed.length > MAX_SEED_LENGTH) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  return seed;
}

function decodeScheduleSeed(rawSeed: string) {
  const seed = rawSeed.trim();
  if (seed.length > MAX_SEED_LENGTH) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  const prefix = [EXEMPTED_SEED_PREFIX, SEED_PREFIX, COMPACT_SEED_PREFIX, LEGACY_SEED_PREFIX].find((prefix) => seed.startsWith(prefix));
  if (!prefix) {
    if (/^TUCC\d+\./i.test(seed)) {
      throw new ScheduleSeedError("unsupported", "This TU Class Check seed version is not supported.");
    }
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed.");
  }
  const encodedPayload = seed.slice(prefix.length);
  if (!encodedPayload || !/^[A-Za-z0-9_-]+$/.test(encodedPayload)) {
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed.");
  }

  try {
    const bytes = fromBase64Url(encodedPayload);
    if (prefix === EXEMPTED_SEED_PREFIX) return readExemptedSeedPayload(bytes);
    if (prefix === LEGACY_SEED_PREFIX) {
      return { references: readLegacyCourses(bytes), exemptedReferences: [] as SeedExemptedCourseReference[] };
    }
    const references = prefix === COMPACT_SEED_PREFIX ? readCompactCourses(bytes) : readOptimizedCourses(bytes);
    return { references, exemptedReferences: [] as SeedExemptedCourseReference[] };
  } catch (error) {
    if (error instanceof ScheduleSeedError) throw error;
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed.");
  }
}

export function readScheduleSeed(rawSeed: string): SeedCourseReference[] {
  return decodeScheduleSeed(rawSeed).references;
}

// Accept raw codes, fragments, and pasted share links, including codes wrapped
// onto multiple lines by messaging apps. A pasted URL is never navigated to.
export function readScheduleSeedInput(input: string) {
  if (input.length > MAX_SEED_LENGTH * 3 + 2_048) {
    throw new ScheduleSeedError("too-large", "This seed is too large.");
  }
  const value = input.trim();
  let fragment = value;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.pathname !== "/import" && url.pathname !== "/import/") throw new Error();
      fragment = url.hash;
      if (!fragment) throw new Error();
    } catch {
      throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed link.");
    }
  }
  const rawFragment = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  let seed: string;
  try {
    seed = decodeURIComponent(rawFragment).replace(/\s+/g, "");
  } catch {
    throw new ScheduleSeedError("invalid", "Invalid TU Class Check seed link.");
  }
  const decoded = decodeScheduleSeed(seed);
  return decoded.exemptedReferences.length > 0
    ? { seed, references: decoded.references, exemptedReferences: decoded.exemptedReferences }
    : { seed, references: decoded.references };
}

export function readScheduleSeedFromFragment(fragment: string) {
  return readScheduleSeedInput(fragment);
}

export function createScheduleShareUrl(origin: string, seed: string) {
  const { seed: normalizedSeed } = readScheduleSeedInput(seed);
  let normalizedOrigin: string;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    normalizedOrigin = url.origin;
  } catch {
    throw new ScheduleSeedError("invalid", "A valid application origin is required.");
  }
  return `${normalizedOrigin}/import#${normalizedSeed}`;
}
