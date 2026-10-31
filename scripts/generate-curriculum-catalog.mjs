import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const sourcePath = resolve(process.argv[2] || "E:/Chukite/TU Faculty/TU-Faculty-Major-Inventory.csv");
const outputPath = resolve(process.argv[3] || "src/data/curriculum-catalog.json");

function parseCsv(input) {
  input = input.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(value);
      value = "";
    } else if (character === "\n") {
      row.push(value.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }

  if (value || row.length) {
    row.push(value.replace(/\r$/, ""));
    rows.push(row);
  }

  const [headers, ...records] = rows;
  return records
    .filter((record) => record.some(Boolean))
    .map((record) => Object.fromEntries(headers.map((header, index) => [header, record[index] || ""])));
}

const facultyDefinitions = {
  "Faculty of Engineering": ["engineering", "คณะวิศวกรรมศาสตร์", "Faculty of Engineering"],
  "คณะวิศวกรรมศาสตร์": ["engineering", "คณะวิศวกรรมศาสตร์", "Faculty of Engineering"],
  "Sirindhorn International Institute of Technology": ["siit", "สถาบันเทคโนโลยีนานาชาติสิรินธร", "Sirindhorn International Institute of Technology"],
  "สถาบันเทคโนโลยีนานาชาติสิรินธร": ["siit", "สถาบันเทคโนโลยีนานาชาติสิรินธร", "Sirindhorn International Institute of Technology"],
  "Thammasat Business School": ["business", "คณะพาณิชยศาสตร์และการบัญชี", "Thammasat Business School"],
  "คณะพาณิชยศาสตร์และการบัญชี": ["business", "คณะพาณิชยศาสตร์และการบัญชี", "Thammasat Business School"],
  "Thammasat Design School": ["architecture", "คณะสถาปัตยกรรมศาสตร์และการผังเมือง", "Thammasat Design School"],
  "คณะสถาปัตยกรรมศาสตร์และการผังเมือง": ["architecture", "คณะสถาปัตยกรรมศาสตร์และการผังเมือง", "Thammasat Design School"],
  "คณะทันตแพทยศาสตร์": ["dentistry", "คณะทันตแพทยศาสตร์", "Faculty of Dentistry"],
  "คณะนิติศาสตร์": ["law", "คณะนิติศาสตร์", "Faculty of Law"],
  "คณะพยาบาลศาสตร์": ["nursing", "คณะพยาบาลศาสตร์", "Faculty of Nursing"],
  "คณะแพทยศาสตร์": ["medicine", "คณะแพทยศาสตร์", "Faculty of Medicine"],
  "คณะเภสัชศาสตร์": ["pharmacy", "คณะเภสัชศาสตร์", "Faculty of Pharmacy"],
  "คณะรัฐศาสตร์": ["political-science", "คณะรัฐศาสตร์", "Faculty of Political Science"],
  "คณะวารสารศาสตร์และสื่อสารมวลชน": ["journalism", "คณะวารสารศาสตร์และสื่อสารมวลชน", "Faculty of Journalism and Mass Communication"],
  "คณะวิทยาการเรียนรู้และศึกษาศาสตร์": ["learning-sciences", "คณะวิทยาการเรียนรู้และศึกษาศาสตร์", "Faculty of Learning Sciences and Education"],
  "คณะวิทยาศาสตร์และเทคโนโลยี": ["science", "คณะวิทยาศาสตร์และเทคโนโลยี", "Faculty of Science and Technology"],
  "คณะศิลปกรรมศาสตร์": ["fine-arts", "คณะศิลปกรรมศาสตร์", "Faculty of Fine and Applied Arts"],
  "คณะศิลปศาสตร์": ["liberal-arts", "คณะศิลปศาสตร์", "Faculty of Liberal Arts"],
  "คณะเศรษฐศาสตร์": ["economics", "คณะเศรษฐศาสตร์", "Faculty of Economics"],
  "คณะสหเวชศาสตร์": ["allied-health", "คณะสหเวชศาสตร์", "Faculty of Allied Health Sciences"],
  "คณะสังคมวิทยาและมานุษยวิทยา": ["sociology", "คณะสังคมวิทยาและมานุษยวิทยา", "Faculty of Sociology and Anthropology"],
  "คณะสังคมสงเคราะห์ศาสตร์": ["social-administration", "คณะสังคมสงเคราะห์ศาสตร์", "Faculty of Social Administration"],
  "คณะสาธารณสุขศาสตร์": ["public-health", "คณะสาธารณสุขศาสตร์", "Faculty of Public Health"],
  "วิทยาลัยนวัตกรรม": ["innovation", "วิทยาลัยนวัตกรรม", "College of Innovation"],
  "วิทยาลัยนานาชาติปรีดี พนมยงค์": ["pbic", "วิทยาลัยนานาชาติปรีดี พนมยงค์", "Pridi Banomyong International College"],
  "วิทยาลัยพัฒนศาสตร์ ป๋วย อึ๊งภากรณ์": ["development-studies", "วิทยาลัยพัฒนศาสตร์ ป๋วย อึ๊งภากรณ์", "Puey Ungphakorn School of Development Studies"],
  "วิทยาลัยแพทยศาสตร์นานาชาติจุฬาภรณ์": ["cicm", "วิทยาลัยแพทยศาสตร์นานาชาติจุฬาภรณ์", "Chulabhorn International College of Medicine"],
  "วิทยาลัยโลกคดีศึกษา": ["global-studies", "วิทยาลัยโลกคดีศึกษา", "School of Global Studies"],
  "วิทยาลัยสหวิทยาการ": ["interdisciplinary", "วิทยาลัยสหวิทยาการ", "College of Interdisciplinary Studies"],
};

const rows = parseCsv(readFileSync(sourcePath, "utf8"));
const facultyOrder = [];
const facultyMap = new Map();
const programs = [];
// Correct the display label after deriving the existing id from the inventory.
// Keeping that id preserves saved student-plan selections.
const reviewedDisplayNames = {
  "business-acc03835fb20": {
    nameTh: "บัญชีบัณฑิต (หลักสูตรนานาชาติ) — การบัญชี",
    nameEn: "B.Acc. International — Accounting",
  },
};

for (const row of rows) {
  const definition = facultyDefinitions[row.faculty_or_school];
  if (!definition) throw new Error(`Missing faculty definition: ${row.faculty_or_school}`);
  const [facultyId, nameTh, nameEn] = definition;
  if (!facultyMap.has(facultyId)) {
    const faculty = { id: facultyId, nameTh, nameEn };
    facultyMap.set(facultyId, faculty);
    facultyOrder.push(faculty);
  }

  const sourceName = row.program_or_major.trim();
  const containsThai = /[\u0E00-\u0E7F]/.test(sourceName);
  const hash = createHash("sha256")
    .update(`${facultyId}\u0000${sourceName}`)
    .digest("hex")
    .slice(0, 12);
  const id = `${facultyId}-${hash}`;
  programs.push({
    id,
    facultyId,
    nameTh: sourceName,
    nameEn: sourceName,
    sourceLanguage: containsThai ? "th" : "en",
    sourceUrl: row.official_website_or_contact_text,
    ...reviewedDisplayNames[id],
  });
}

const additions = JSON.parse(readFileSync(new URL("./curriculum-inventory-additions.json", import.meta.url), "utf8"));
let addedPrograms = 0;
for (const addition of additions.programs) {
  if (!facultyMap.has(addition.facultyId)) throw new Error(`Missing faculty for reviewed addition: ${addition.facultyId}`);
  const hash = createHash("sha256").update(`${addition.facultyId}\u0000${addition.nameTh}`).digest("hex").slice(0, 12);
  const id = `${addition.facultyId}-${hash}`;
  if (programs.some((program) => program.id === id)) continue;
  programs.push({ id, facultyId: addition.facultyId, nameTh: addition.nameTh, nameEn: addition.nameEn,
    sourceLanguage: addition.sourceLanguage, sourceUrl: addition.sourceUrl });
  addedPrograms += 1;
}

writeFileSync(
  outputPath,
  `${JSON.stringify({
    provenance: {
      inventory: "TU-Faculty-Major-Inventory.csv",
      inventoryRows: rows.length,
      reviewedAdditions: { file: "scripts/curriculum-inventory-additions.json", count: addedPrograms, reviewedAt: additions.reviewedAt },
      note: "Generated from the local official-source inventory in E:/Chukite/TU Faculty plus documented official major additions. Existing ids are preserved.",
    },
    faculties: facultyOrder,
    programs,
  }, null, 2)}\n`,
  "utf8",
);

console.log(`Generated ${programs.length} programs across ${facultyOrder.length} faculties at ${outputPath}`);
