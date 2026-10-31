import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { performance } from "node:perf_hooks";
import { deepStrictEqual } from "node:assert";
import ts from "typescript";

// Execute the pure domain modules without introducing a runtime dependency.
const require = createRequire(import.meta.url);
const modules = new Map();
function load(path) {
  if (modules.has(path)) return modules.get(path);
  const loadedModule = { exports: {} };
  modules.set(path, loadedModule.exports);
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
  const localRequire = (name) => name.startsWith(".") ? load(resolve(dirname(path), `${name}.ts`)) : require(name);
  new Function("require", "module", "exports", compiled)(localRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const { findConflicts, parseMeetings } = load(fileURLToPath(new URL("../src/lib/schedule.ts", import.meta.url)));
const { courseSectionKey, findSectionRecommendations } = load(fileURLToPath(new URL("../src/lib/section-recommendations.ts", import.meta.url)));
const days = ["MON", "TUE", "WED", "THU", "FRI"];
const meeting = (day, start) => `${days[day % 5]} ${String(start).padStart(2, "0")}:00-${String(start + 2).padStart(2, "0")}:00 R1`;
const courses = Array.from({ length: 16 }, (_, index) => ({
  id: `course-${index}`, code: `AA${100 + index}`, section: "1", academicYear: 2569, semester: 1,
  nameTh: "Example", nameEn: "Example", credits: "1", campus: "", instructor: "", note: "",
  capacity: 0, available: 0, enrolled: 0, planYear: 1, planTerm: 1,
  studyTime: [meeting(index, 9), meeting(index + 1, 10), meeting(index + 2, 11)].join("\n"),
  testTime: "MIDTERM 12/10/69 09:00-12:00 R1 FINAL 12/12/69 09:00-12:00 R1",
}));
const sections = Object.fromEntries(courses.map((course, index) => [courseSectionKey(course), Array.from({ length: 40 }, (_, section) => ({
  ...course, id: `${course.id}-alternative-${section}`, section: String(section + 2),
  studyTime: [meeting(index + section, 8 + section % 7), meeting(index + section + 2, 9 + section % 7)].join("\n"),
}))]));
const conflicts = findConflicts(courses);

function completeRecalculation() {
  const classConflicts = conflicts.filter((conflict) => conflict.kind === "class");
  return courses.flatMap((course) => {
    if (!classConflicts.some((conflict) => conflict.first === course.code || conflict.second === course.code)) return [];
    const alternatives = sections[courseSectionKey(course)]
      .filter((section) => section.id !== course.id && section.studyTime !== course.studyTime && parseMeetings(section).length)
      .map((section) => ({ section, remainingConflicts: findConflicts(courses.map((current) => current.id === course.id ? section : current)).filter((conflict) => conflict.kind === "class").length }))
      .filter((entry) => entry.remainingConflicts < classConflicts.length)
      .sort((left, right) => left.remainingConflicts - right.remainingConflicts);
    return alternatives[0] ? [{ course, section: alternatives[0].section, removedConflicts: classConflicts.length - alternatives[0].remainingConflicts }] : [];
  });
}
const optimized = () => findSectionRecommendations(courses, sections, conflicts);
deepStrictEqual(optimized(), completeRecalculation());
function medianTime(action) {
  for (let index = 0; index < 3; index += 1) action();
  const times = Array.from({ length: 15 }, () => { const start = performance.now(); action(); return performance.now() - start; });
  return times.sort((left, right) => left - right)[7];
}
const beforeMs = medianTime(completeRecalculation);
const afterMs = medianTime(optimized);
console.log(JSON.stringify({ courses: courses.length, alternativesPerCourse: 40, medianOf: 15, beforeMs, afterMs, speedup: beforeMs / afterMs, matchingRecommendations: true }, null, 2));
