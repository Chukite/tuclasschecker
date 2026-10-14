import { createRequire } from "node:module";
import { resolve } from "node:path";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const virtualStore = resolve("node_modules/.pnpm");
const patched = readdirSync(virtualStore).find((name) => name.startsWith("braces@3.0.3_patch_hash="));
if (!patched) throw new Error("The required braces security patch is missing.");
const braces = require(resolve(virtualStore, patched, "node_modules/braces")) as ((input: string, options?: object) => string[]) & { expand: (input: string) => string[] };

describe("patched braces dependency", () => {
  it("preserves ordinary glob expansion", () => {
    expect(braces.expand("src/{app,lib}/**/*.{ts,tsx}")).toEqual(["src/app/**/*.ts", "src/app/**/*.tsx", "src/lib/**/*.ts", "src/lib/**/*.tsx"]);
  });
  it.each(["{", "("])("rejects excessive %s nesting before recursive traversal", (open) => {
    const close = open === "{" ? "}" : ")";
    const input = open.repeat(2_000) + "a,b" + close.repeat(2_000);
    expect(() => braces(input)).toThrow(/maximum depth/);
    expect(() => braces.expand(input)).toThrow(/maximum depth/);
  });
});
