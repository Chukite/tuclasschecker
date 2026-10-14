import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = resolve(root, "src/data/curriculum-courses.json");
const outputPath = resolve(root, "src/data/general-education-courses.json");

const areas = [
  { id: "global", nameTh: "ความเท่าทันโลกและสังคม", nameEn: "Global awareness and social literacy" },
  { id: "aesthetics", nameTh: "สุนทรียะและทักษะการสื่อสาร", nameEn: "Aesthetics and communication skills" },
  { id: "mathematics-science", nameTh: "คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี", nameEn: "Mathematics, science and technology" },
  { id: "wellbeing", nameTh: "สุขภาวะและทักษะแห่งอนาคต", nameEn: "Well-being and future skills" },
  { id: "social-service", nameTh: "การบริการสังคมและการเรียนรู้จากการปฏิบัติ", nameEn: "Social services and experiential learning" },
  { id: "unspecified", nameTh: "ไม่ระบุหมวดในแหล่งข้อมูล", nameEn: "Area not specified by source" },
];
const areaIdBySourceName = new Map(areas.slice(0, 5).map((area) => [area.nameEn, area.id]));

// These documents contain extraction bugs where a stale/shared General
// Education heading is applied to adjacent major courses. Do not trust those
// generic labels by themselves; area labels from other sources still count.
const falsePositiveDocuments = new Set([
  "Fine-Arts/Creative-Industrial-Crafts-Design-Curriculum.pdf",
  "Law/LLB-Business-Law-Handbook-2024.pdf",
  "Puey-Ungphakorn-Development-Studies/BA-Human-Social-Development-Innovation-2566-Current.pdf",
]);
// These approved curricula use the revised 2570 framework. Some reused codes
// have different titles and outcomes; do not merge them into the older catalog.
const revisedFrameworkDocuments = new Set([
  "College-of-Innovation/BSc-Digital-Transformation-Innovation-International-2570.pdf",
  "Interdisciplinary-Studies/SUMA-Curriculum-2569.pdf",
  "Liberal-Arts/IGC-Curriculum-SIP-2026-10.pdf",
]);
const verifiedCourseDetails = {
  GTS123: {
    nameTh: "ความรู้เบื้องต้นเกี่ยวกับคอมพิวเตอร์และการเขียนโปรแกรม",
    nameEn: "Introduction to Computers and Programming",
    credits: 3,
  },
  GTS131: {
    nameTh: "การหมุนเวียนเพื่อการพัฒนาที่ยั่งยืน",
    nameEn: "Circularity for Sustainable Development",
    credits: 3,
  },
  TU331: {
    nameTh: "การฝึกปฏิบัติงานด้วยทักษะระดับสูงในสถานประกอบการจริง 1",
    nameEn: "Learning through Advanced Practices in Selected Organizations 1",
    credits: 9,
  },
  TU332: {
    nameTh: "การฝึกปฏิบัติงานด้วยทักษะระดับสูงในสถานประกอบการจริง 2",
    nameEn: "Learning through Advanced Practices in Selected Organizations 2",
    credits: 9,
  },
  TU333: {
    nameTh: "การปฏิบัติงานเต็มเวลาในสถานประกอบการจริง",
    nameEn: "Full-time Practices for Credits",
    credits: 15,
  },
};

const source = JSON.parse(await readFile(sourcePath, "utf8"));
const byCode = new Map();
const addCourseRow = (code, areaId, document, row) => {
  if (!code) return;
  const normalizedCode = String(code).replace(/\s+/g, "").toUpperCase();
  const entry = byCode.get(normalizedCode) ?? { code: normalizedCode, areaIds: new Set(), rows: [], sourceDocuments: new Set() };
  entry.areaIds.add(areaId);
  entry.rows.push(row);
  entry.sourceDocuments.add(document);
  byCode.set(normalizedCode, entry);
};

for (const [document, value] of Object.entries(source.documents)) {
  if (revisedFrameworkDocuments.has(document)) continue;
  for (const row of value.courses ?? []) {
    if (!row.code) continue;
    const areaId = areaIdBySourceName.get(row.groupEn);
    if (areaId) {
      addCourseRow(row.code, areaId, document, row);
      continue;
    }
    if (row.groupEn === "General education" && !falsePositiveDocuments.has(document)) {
      addCourseRow(row.code, "unspecified", document, row);
    }
  }
}

const cleanTitle = (value) => typeof value === "string" ? value.replace(/\s+/g, " ").trim() || null : null;
const chooseTitle = (rows) => {
  const counts = new Map();
  for (const row of rows) {
    const nameTh = cleanTitle(row.nameTh);
    const nameEn = cleanTitle(row.nameEn);
    if (!nameTh && !nameEn) continue;
    const key = JSON.stringify([nameTh, nameEn]);
    const value = counts.get(key) ?? { nameTh, nameEn, count: 0 };
    value.count += 1;
    counts.set(key, value);
  }
  return [...counts.values()].sort((left, right) =>
    right.count - left.count
      || Number(Boolean(right.nameTh)) + Number(Boolean(right.nameEn)) - Number(Boolean(left.nameTh)) - Number(Boolean(left.nameEn))
      || (right.nameEn?.length ?? 0) - (left.nameEn?.length ?? 0),
  )[0] ?? { nameTh: null, nameEn: null };
};
const chooseCredits = (rows) => {
  const counts = new Map();
  for (const row of rows) {
    if (typeof row.credits !== "number") continue;
    counts.set(row.credits, (counts.get(row.credits) ?? 0) + 1);
  }
  return [...counts].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0]?.[0] ?? null;
};

const courses = [...byCode.values()].map((entry) => {
  const title = chooseTitle(entry.rows);
  const verified = verifiedCourseDetails[entry.code];
  const specificAreas = areas.filter((area) => area.id !== "unspecified" && entry.areaIds.has(area.id));
  // A generic "General education" heading means that source omitted the area;
  // it is not a second area assignment when another source names the area.
  const areasForCourse = specificAreas.length
    ? specificAreas
    : areas.filter((area) => area.id === "unspecified" && entry.areaIds.has(area.id));
  return {
    code: entry.code,
    nameTh: verified?.nameTh ?? title.nameTh,
    nameEn: verified?.nameEn ?? title.nameEn,
    credits: verified?.credits ?? chooseCredits(entry.rows),
    areas: areasForCourse.map((area) => area.id),
    areaVariesBySource: specificAreas.length > 1,
    sourceDocuments: [...entry.sourceDocuments].sort(),
  };
}).sort((left, right) => left.code.localeCompare(right.code, "en"));

const registrarPoolDocument = "Official-Web-Source-Pages/Registrar-Science-Environmental-Science-2566.html";
const registrarPoolCodes = new Set((source.documents[registrarPoolDocument]?.courses ?? [])
  .filter((row) => row.groupEn === "General education" && row.code)
  .map((row) => String(row.code).replace(/\s+/g, "").toUpperCase()));
const areaClassifiedCodes = new Set([...byCode]
  .filter(([, entry]) => [...entry.areaIds].some((areaId) => areaId !== "unspecified"))
  .map(([code]) => code));
const falsePositiveCodes = new Set(Object.entries(source.documents)
  .filter(([document]) => falsePositiveDocuments.has(document))
  .flatMap(([, value]) => (value.courses ?? [])
    .filter((row) => row.groupEn === "General education" && row.code)
    .map((row) => String(row.code).replace(/\s+/g, "").toUpperCase()))
  .filter((code) => !areaClassifiedCodes.has(code)));
const countsByArea = Object.fromEntries(areas.map((area) => [area.id, courses.filter((course) => course.areas.includes(area.id)).length]));
const output = {
  provenance: {
    generatedFrom: "src/data/curriculum-courses.json",
    scope: "All distinct coded courses explicitly placed in one of the five GenEd areas in the available TU curriculum sources, plus explicit GenEd entries whose source does not identify an area.",
    areaTaxonomy: "The five area labels in the available curricula through academic year 2569; the revised 2570 outcome-based framework for new entrants is kept separate.",
    futureFrameworkNote: "Approved 2570 program curricula are recorded in their own Study Report course lists. Their revised GE courses are excluded from this older-framework directory.",
    excludedRevisedFrameworkDocuments: [...revisedFrameworkDocuments].sort(),
    baseRegistrarPoolDocument: registrarPoolDocument,
    baseRegistrarPoolUniqueCourseCount: registrarPoolCodes.size,
    sourceDocumentCount: new Set(courses.flatMap((course) => course.sourceDocuments)).size,
    uniqueCourseCount: courses.length,
    countsByArea,
    areaVariesBySourceCount: courses.filter((course) => course.areaVariesBySource).length,
    excludedFalsePositiveCodeCount: falsePositiveCodes.size,
    notes: [
      "Courses that different source curricula place in different GenEd areas retain every observed area; they are not forced into a single category.",
      "The area-not-specified group is used only when a curriculum explicitly labels a course General education but gives no one of the five area labels.",
      "Generic General education headings in the Fine Arts/CID, Law/LLB Business Law, and Puey/PCD documents are not accepted on their own; 35 unique codes supported only by those headings are excluded.",
      "Five course records were supplemented or corrected from TU Registrar and SIIT catalog course records.",
      "This is a curriculum-source catalog, not a promise that every course is accepted by every student's degree plan or is offered in the current term.",
    ],
  },
  areas,
  courses,
};

await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(`Wrote ${courses.length} unique courses across ${output.areas.length} area labels from ${output.provenance.sourceDocumentCount} source documents.`);
