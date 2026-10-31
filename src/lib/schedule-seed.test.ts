import { describe, expect, it } from "vitest";
import { Buffer } from "node:buffer";
import {
  createScheduleSeed,
  createScheduleShareUrl,
  MAX_SEED_COURSES,
  MAX_SEED_LENGTH,
  readScheduleSeed,
  readScheduleSeedFromFragment,
  readScheduleSeedInput,
  ScheduleSeedError,
} from "./schedule-seed";
import { MAX_STUDY_PLAN_YEARS, type PlannedCourse } from "./types";

// A frozen export from the original TUCC1 implementation, independent of the
// current encoder, protects plans that people have already shared.
const LEGACY_FIXTURE = "TUCC1.eyJ2ZXJzaW9uIjoxLCJjb3Vyc2VzIjpbWyJlbDEwNS05MTAwMDEiLCJFTDEwNSIsMjU2OSwxLCI5MTAwMDEiLDMsMl1dfQ";

function reference(value: PlannedCourse) {
  const { id, code, academicYear, semester, section, planYear, planTerm } = value;
  return { id, code, academicYear, semester, section, planYear, planTerm };
}

function course(overrides: Partial<PlannedCourse> = {}): PlannedCourse {
  return {
    id: "el105-910001",
    academicYear: 2569,
    semester: 1,
    code: "EL105",
    nameTh: "ภาษาอังกฤษพื้นฐาน",
    nameEn: "Foundation English",
    section: "910001",
    credits: "3",
    studyTime: "MON 09:30-12:30 SC101",
    testTime: "",
    campus: "RANGSIT",
    instructor: "Instructor",
    capacity: 30,
    enrolled: 20,
    available: 10,
    note: "",
    planYear: 1,
    planTerm: 1,
    ...overrides,
  };
}

describe("schedule seed share links", () => {
  it("generates a valid fragment-only share URL", () => {
    const seed = createScheduleSeed([course()]);
    const link = createScheduleShareUrl("https://example.com/planner?ignored=1", seed);

    expect(link).toBe(`https://example.com/import#${seed}`);
    expect(link.split("#")[0]).not.toContain(seed);
    expect(link).not.toContain("email");
    expect(link).not.toContain("account");
  });

  it("parses the seed from a URL fragment", () => {
    const seed = createScheduleSeed([course({ planYear: 3, planTerm: 2 })]);
    const result = readScheduleSeedFromFragment(`#${seed}`);

    expect(result.seed).toBe(seed);
    expect(result.references).toEqual([{
      id: "el105-910001",
      academicYear: 2569,
      semester: 1,
      code: "EL105",
      section: "910001",
      planYear: 3,
      planTerm: 2,
    }]);
  });

  it("rejects malformed and unsupported seeds", () => {
    expect(() => readScheduleSeed("not-a-seed")).toThrow(ScheduleSeedError);
    expect(() => readScheduleSeed("TUCC99.abc")).toThrowError(expect.objectContaining({ code: "unsupported" }));
    expect(() => readScheduleSeedFromFragment("#TUCC1.%ZZ")).toThrowError(expect.objectContaining({ code: "invalid" }));
  });

  it("rejects seeds over the existing size limit", () => {
    const oversized = `TUCC1.${"A".repeat(MAX_SEED_LENGTH)}`;
    expect(() => readScheduleSeed(oversized)).toThrowError(expect.objectContaining({ code: "too-large" }));
  });

  it("enforces the maximum course count when exporting", () => {
    const courses = Array.from({ length: MAX_SEED_COURSES + 1 }, (_, index) => course({
      id: `course-${index}`,
      code: `C${String(index).padStart(3, "0")}`,
    }));
    expect(() => createScheduleSeed(courses)).toThrowError(expect.objectContaining({ code: "too-many-courses" }));
  });
});

describe("schedule seed compatibility and compact encoding", () => {
  it.each([1, 2] as const)("preserves extended study years in version %i", (version) => {
    for (let planYear = 1; planYear <= MAX_STUDY_PLAN_YEARS; planYear += 1) {
      for (const semester of [1, 2, 3]) {
        for (const planTerm of [1, 2, 3] as const) {
          const shared = course({ planYear, planTerm, semester });
          expect(readScheduleSeed(createScheduleSeed([shared], { version }))).toEqual([reference(shared)]);
        }
      }
    }
  });

  it("keeps the original compact positions compatible after adding extended years", () => {
    expect(readScheduleSeed("TUCC2.AQoJBwxlbDEwNS05MTAwMDEFRUwxMDUGOTEwMDAx"))
      .toEqual([reference(course({ planYear: 3, planTerm: 2 }))]);
  });

  it.each([1, 2] as const)("rejects study years outside the supported range in version %i", (version) => {
    for (const planYear of [0, MAX_STUDY_PLAN_YEARS + 1, 1.5]) {
      expect(() => createScheduleSeed([course({ planYear })], { version }))
        .toThrowError(expect.objectContaining({ code: "invalid" }));
    }
  });

  it("reads seeds issued by the original app", () => {
    expect(readScheduleSeed(LEGACY_FIXTURE)).toEqual([reference(course({ planYear: 3, planTerm: 2 }))]);
  });

  it("can still export the original format byte for byte", () => {
    expect(createScheduleSeed([course({ planYear: 3, planTerm: 2 })], { version: 1 })).toBe(LEGACY_FIXTURE);
  });

  it.each([1, 2] as const)("preserves all references and plan positions in version %i", (version) => {
    const courses = Array.from({ length: MAX_SEED_COURSES }, (_, index) => course({
      id: `row-${index}`,
      code: `C${String(index).padStart(3, "0")}`,
      section: String(index).padStart(6, "0"),
      academicYear: index === 0 ? 1 : index === MAX_SEED_COURSES - 1 ? 9_999 : 2568 + Math.floor(index / 36),
      semester: Math.floor(index / 12) % 3 + 1,
      planYear: (Math.floor(index / 3) % 4 + 1) as PlannedCourse["planYear"],
      planTerm: (index % 3 + 1) as PlannedCourse["planTerm"],
    }));
    expect(readScheduleSeed(createScheduleSeed(courses, { version }))).toEqual(courses.map(reference));
  });

  it("produces substantially shorter seeds without discarding IDs or sections", () => {
    const courses = Array.from({ length: MAX_SEED_COURSES }, (_, index) => course({
      id: `el105-${String(index).padStart(6, "0")}`,
      code: `C${String(index).padStart(3, "0")}`,
    }));
    const compact = createScheduleSeed(courses);
    const legacy = createScheduleSeed(courses, { version: 1 });
    expect(compact).toMatch(/^TUCC[23]\./);
    expect(compact.length).toBeLessThan(legacy.length * 0.7);
    expect(readScheduleSeed(compact)).toEqual(readScheduleSeed(legacy));
  });

  it.each([1, 2] as const)("preserves Unicode IDs and normalizes course codes in version %i", (version) => {
    const shared = course({ id: "\uFEFFภาษาไทย-🎓", code: " el105 ", section: " a001 ", planYear: 4, planTerm: 3 });
    expect(readScheduleSeed(createScheduleSeed([shared], { version }))).toEqual([
      reference({ ...shared, code: "EL105", section: "A001" }),
    ]);
    expect(readScheduleSeed(createScheduleSeed([course({ id: "ก".repeat(64) })], { version }))[0].id).toBe("ก".repeat(64));
  });

  it.each([1, 2] as const)("supports empty plans in version %i", (version) => {
    expect(readScheduleSeed(createScheduleSeed([], { version }))).toEqual([]);
  });

  it("rejects every truncated compact payload and extra trailing bytes", () => {
    const seed = createScheduleSeed([course()], { version: 2 });
    const bytes = Buffer.from(seed.slice("TUCC2.".length), "base64url");
    for (let length = 0; length < bytes.length; length += 1) {
      expect(() => readScheduleSeed(`TUCC2.${bytes.subarray(0, length).toString("base64url")}`))
        .toThrowError(expect.objectContaining({ code: "invalid" }));
    }
    expect(() => readScheduleSeed(`TUCC2.${Buffer.concat([bytes, Buffer.from([0])]).toString("base64url")}`))
      .toThrowError(expect.objectContaining({ code: "invalid" }));
  });

  it.each([
    [1, 0, 0, 0], // invalid academic year
    [1, 10, 9, 36], // invalid semester/plan position
    [1, 10, 9, 0, 1, 255, 2, 69, 76, 1, 65], // invalid UTF-8 ID
  ])("rejects invalid compact course data %j", (...bytes: number[]) => {
    expect(() => readScheduleSeed(`TUCC2.${Buffer.from(bytes).toString("base64url")}`))
      .toThrowError(expect.objectContaining({ code: "invalid" }));
  });

  it("enforces the import course limit in both formats", () => {
    const entries = Array.from({ length: MAX_SEED_COURSES + 1 }, () => ["id", "EL105", 2569, 1, "910001", 1, 1]);
    const legacy = `TUCC1.${Buffer.from(JSON.stringify({ version: 1, courses: entries })).toString("base64url")}`;
    const compact = `TUCC2.${Buffer.from([MAX_SEED_COURSES + 1]).toString("base64url")}`;
    for (const seed of [legacy, compact]) {
      expect(() => readScheduleSeed(seed)).toThrowError(expect.objectContaining({ code: "too-many-courses" }));
    }
  });

  it("validates exported course references instead of generating unusable seeds", () => {
    expect(() => createScheduleSeed([course({ code: "not a code" })]))
      .toThrowError(expect.objectContaining({ code: "invalid" }));
    expect(() => createScheduleSeed([course({ id: "\uD800" })]))
      .toThrowError(expect.objectContaining({ code: "invalid" }));
  });
});

describe("pasted schedule seeds", () => {
  it.each([1, 2] as const)("accepts raw seeds, wrapped codes, fragments, and share links in version %i", (version) => {
    const seed = version === 1 ? LEGACY_FIXTURE : createScheduleSeed([course({ planYear: 3, planTerm: 2 })]);
    const inputs = [
      seed,
      `  ${seed}  `,
      seed.match(/.{1,17}/g)!.join("\r\n "),
      `#${seed}`,
      `https://example.com/import#${seed}`,
      `https://example.com/import/?source=chat#${seed}`,
      `#${Array.from(seed, (character) => `%${character.charCodeAt(0).toString(16).padStart(2, "0")}`).join("")}`,
    ];
    for (const input of inputs) {
      expect(readScheduleSeedInput(input)).toEqual({ seed, references: readScheduleSeed(seed) });
    }
  });

  it("creates a local share link from a pasted URL", () => {
    expect(createScheduleShareUrl("https://local.example", `https://sender.example/import#${LEGACY_FIXTURE}`))
      .toBe(`https://local.example/import#${LEGACY_FIXTURE}`);
  });

  it.each([
    "https://example.com/import",
    `https://example.com/other#${LEGACY_FIXTURE}`,
    "javascript:alert(1)",
    "#TUCC1.%ZZ",
  ])("rejects invalid seed input %s", (input) => {
    expect(() => readScheduleSeedInput(input)).toThrowError(expect.objectContaining({ code: "invalid" }));
  });

  it("rejects oversized pasted inputs before decoding", () => {
    expect(() => readScheduleSeedInput(" ".repeat(MAX_SEED_LENGTH * 3 + 2_049)))
      .toThrowError(expect.objectContaining({ code: "too-large" }));
  });
});
