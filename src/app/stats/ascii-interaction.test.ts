import { describe, expect, it } from "vitest";
import { refractScene, RIPPLE_LIFETIME } from "./ascii-interaction";

const cols = 40;
const rows = 20;
const scene = Array.from({ length: rows }, () => "●".repeat(cols)).join("\n");

describe("ASCII scene interaction", () => {
  it("refracts glyphs and colours while preserving the exact scene dimensions", () => {
    const color = new Uint8Array(cols * rows).fill(0);
    const result = refractScene(scene, { color }, [{ x: 20, y: 10, born: 0, strength: 1 }], .25, cols, rows);

    expect(result).not.toBe(scene);
    expect(result.split("\n")).toHaveLength(rows);
    expect(result.split("\n").every((line) => line.length === cols)).toBe(true);
    expect([...color].some((index) => index !== 0)).toBe(true);
    expect([...color].every((index) => [0, 1, 2].includes(index))).toBe(true);
  });

  it("leaves expired and out-of-bounds ripples unchanged", () => {
    const color = new Uint8Array(cols * rows).fill(2);
    const result = refractScene(scene, { color }, [
      { x: 20, y: 10, born: -RIPPLE_LIFETIME, strength: 1 },
      { x: -1000, y: -1000, born: 0, strength: 1 },
    ], .25, cols, rows);

    expect(result).toBe(scene);
    expect([...color].every((index) => index === 2)).toBe(true);
  });

  it("also works without a palette and returns an idle frame without altering it", () => {
    expect(refractScene(scene, undefined, [], 0, cols, rows)).toBe(scene);
    expect(refractScene(scene, undefined, [{ x: 20, y: 10, born: 0, strength: 1 }], .25, cols, rows)).not.toBe(scene);
  });
});
