/** Export the actual app catalog, then audit its local official sources.
 * Usage: node scripts/audit-curriculum.mjs [source-root] [output-directory] [--export-only]
 * Python dependencies: pymupdf, pypdf, beautifulsoup4.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDirectory = join(root, "node_modules/.cache/curriculum-audit");
mkdirSync(cacheDirectory, { recursive: true });
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file).exports;
  if (file.endsWith(".json")) return JSON.parse(readFileSync(file, "utf8"));
  const loadedModule = { exports: {} };
  modules.set(file, loadedModule);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: file,
  }).outputText;
  const localRequire = (name) => {
    if (!name.startsWith("@/")) return require(name);
    let target = join(root, "src", name.slice(2));
    if (!extname(target)) target += ".ts";
    return load(target);
  };
  new Function("require", "module", "exports", compiled)(localRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const curriculum = load(join(root, "src/lib/curriculum.ts"));
const args = process.argv.slice(2).filter((arg) => arg !== "--export-only");
const sourceRoot = resolve(args[0] || "E:/Chukite/TU Faculty");
const outputDirectory = resolve(args[1] || join(root, "docs/curriculum-audit"));
const effectivePath = join(cacheDirectory, "effective.json");
writeFileSync(effectivePath, JSON.stringify({
  faculties: curriculum.CURRICULUM_FACULTIES,
  programs: curriculum.CURRICULUM_PROGRAMS,
}, null, 2) + "\n");
if (process.argv.includes("--export-only")) {
  process.stdout.write(JSON.stringify({ programsExported: curriculum.CURRICULUM_PROGRAMS.length, effectivePath }) + "\n");
  process.exit(0);
}
const pdfRows = spawnSync(process.env.PYTHON || "python", [
  "-X", "utf8", join(root, "scripts/audit-curriculum-pdf-rows.py"), sourceRoot,
  "--output", outputDirectory,
], { cwd: root, stdio: "inherit", shell: false });
if (pdfRows.error) throw pdfRows.error;
if (pdfRows.status !== 0) process.exit(pdfRows.status ?? 1);
const result = spawnSync(process.env.PYTHON || "python", [
  "-X", "utf8", join(root, "scripts/audit-curriculum-sources.py"),
  "--effective", effectivePath,
  "--source-root", sourceRoot,
  "--output", outputDirectory,
], { cwd: root, stdio: "inherit", shell: false });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
