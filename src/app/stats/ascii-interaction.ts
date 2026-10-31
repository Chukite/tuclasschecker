import type { Env } from "@/components/ascii/types";

export type SceneRipple = {
  x: number;
  y: number;
  born: number;
  strength: number;
};

export const RIPPLE_LIFETIME = 2.8;

/** Refract a glyph field into expanding ASCII ripples. */
export function refractScene(
  text: string,
  env: Env | undefined,
  ripples: readonly SceneRipple[],
  time: number,
  cols: number,
  rows: number,
) {
  if (!ripples.length) return text;
  const glyphs = text.split("");
  const originalColors = env?.color?.slice();
  const color = env?.color;

  for (const ripple of ripples) {
    const age = Math.max(0, time - ripple.born);
    if (age >= RIPPLE_LIFETIME) continue;
    const radius = 1 + age * 13;
    const strength = ripple.strength * (1 - age / RIPPLE_LIFETIME) ** 2;
    const reach = radius + 4;
    const left = Math.max(0, Math.floor(ripple.x - reach));
    const right = Math.min(cols - 1, Math.ceil(ripple.x + reach));
    const top = Math.max(0, Math.floor(ripple.y - reach / 1.7));
    const bottom = Math.min(rows - 1, Math.ceil(ripple.y + reach / 1.7));

    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        const dx = col - ripple.x;
        const dy = (row - ripple.y) * 1.7;
        const distance = Math.hypot(dx, dy);
        const ring = Math.exp(-(((distance - radius) / 1.8) ** 2));
        if (ring * strength < .025) continue;
        const wave = Math.sin((distance - radius) * 2) * ring * strength;
        const sourceCol = Math.max(0, Math.min(cols - 1, Math.round(col + dx / (distance || 1) * wave * 2.4)));
        const sourceRow = Math.max(0, Math.min(rows - 1, Math.round(row + dy / (distance || 1) * wave)));
        const index = row * (cols + 1) + col;
        glyphs[index] = text[sourceRow * (cols + 1) + sourceCol];
        if (color && originalColors) color[row * cols + col] = originalColors[sourceRow * cols + sourceCol];

        // Brighten a few dots on the crest of the ripple.
        if (ring * strength > .22 && (col + row) % 3 === 0) {
          glyphs[index] = "·";
          if (color) color[row * cols + col] = row >= rows * .6 ? 2 : 1;
        }
      }
    }
  }
  return glyphs.join("");
}
