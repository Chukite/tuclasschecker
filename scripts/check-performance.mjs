import { gzipSync } from "node:zlib";
import { writeFile } from "node:fs/promises";

// Run against `next start` after a production build. Development bundles include
// debugging code and are deliberately not subject to these budgets.
const baseUrl = new URL(process.argv[2] ?? "http://localhost:3000");
const outputPath = process.argv[3];
const routes = ["/", "/study-report", "/import", "/how-to-use", "/credit", "/stats", "/update", "/terms", "/privacy", "/reset-password", "/verify-email", "/admin/login", "/stastic"];
const budgets = { javascriptBytes: 1_500_000, gzipBytes: 450_000 };
const assets = new Map();
const results = [];

async function get(path) {
  const response = await fetch(new URL(path, baseUrl), { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response;
}

console.log("Route\tJavaScript (kB)\tGzip estimate (kB)\tBudget");
for (const route of routes) {
  const response = await get(route);
  if (new URL(response.url).pathname !== route) throw new Error(`${route}: redirected to ${response.url}; disable maintenance mode to measure the intended page`);
  const html = await response.text();
  if (route === "/" && !/<link\b(?=[^>]*\bas="font")(?=[^>]*\bhref="\/fonts\/TUFont\.woff2")(?=[^>]*\brel="preload")/.test(html)) throw new Error("The shared heading font must be discoverable in the initial HTML");
  const scripts = [...new Set([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js[^" ]*)"/g)].map((match) => match[1]))];
  if (!scripts.length) throw new Error(`${route}: no page scripts found`);
  let javascriptBytes = 0;
  let gzipBytes = 0;
  for (const src of scripts) {
    if (!assets.has(src)) {
      if (new URL(src, baseUrl).origin !== baseUrl.origin) throw new Error(`Unexpected external script: ${src}`);
      const body = Buffer.from(await (await get(src)).arrayBuffer());
      assets.set(src, { bytes: body.length, gzipBytes: gzipSync(body).length });
    }
    const asset = assets.get(src);
    javascriptBytes += asset.bytes;
    gzipBytes += asset.gzipBytes;
  }
  const passed = javascriptBytes <= budgets.javascriptBytes && gzipBytes <= budgets.gzipBytes;
  results.push({ route, scripts: scripts.length, javascriptBytes, gzipBytes, htmlBytes: Buffer.byteLength(html), passed });
  console.log(`${route}\t${(javascriptBytes / 1000).toFixed(1)}\t${(gzipBytes / 1000).toFixed(1)}\t${passed ? "PASS" : "FAIL"}`);
}

const catalogResponse = await get("/api/curriculum");
const catalogBody = await catalogResponse.text();
const catalog = JSON.parse(catalogBody);
if (!catalogResponse.headers.get("cache-control")?.includes("public")) throw new Error("Public curriculum responses must be cacheable");
if (Buffer.byteLength(catalogBody) > 250_000) throw new Error("The profile selector catalog unexpectedly contains detailed curriculum data");
if (!Array.isArray(catalog.programs) || !catalog.programs.length) throw new Error("Curriculum selector catalog is empty");
console.log(`Profile selector catalog: ${(Buffer.byteLength(catalogBody) / 1000).toFixed(1)} kB; ${catalog.programs.length} programs`);

const headingFont = Buffer.from(await (await get("/fonts/TUFont.woff2")).arrayBuffer());
if (headingFont.subarray(0, 4).toString() !== "wOF2" || headingFont.length > 30_000) throw new Error("Heading font must remain a WOFF2 asset below 30 kB");
console.log(`Preloaded heading font: ${(headingFont.length / 1000).toFixed(1)} kB`);

if (outputPath) await writeFile(outputPath, JSON.stringify({ budgets, results, selectorBytes: Buffer.byteLength(catalogBody), headingFontBytes: headingFont.length }, null, 2));
if (results.some((result) => !result.passed)) process.exitCode = 1;
