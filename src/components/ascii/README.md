# ascii.rest / locally bundled scenes

Source copied from the official [ascii.rest registry](https://ascii.rest/docs/copy/)
on 2026-10-10:

- `core.json`: `types.ts` and `mount.ts`
- `earthrise.json`: `pieces/earthrise.ts`
- `varanasi-ghats.json`: `pieces/varanasi-ghats.ts`
- `alpine-dawn.json`: `pieces/alpine-dawn.ts`

Upstream: https://github.com/bas3line/ascii

Copyright (c) 2026 bas3line. MIT licensed; see [LICENSE](./LICENSE).
The copied files are bundled locally and require no external scripts or runtime
requests. Local changes split comma assignments and use `const` where required
by this project's ESLint rules; the scene and renderer retain upstream behavior.

`src/app/credit/CreditHeroVisual.tsx` embeds the scene without a surrounding UI
and reuses its precomputed terrain across React effect remounts. The upstream
renderer handles resizing, offscreen suspension, tab visibility and reduced
motion.

`src/app/stats/StatsScene.tsx` plays Alpine Dawn in the top half of the
public stats page. `InteractiveAsciiBackground.tsx` independently renders a
sparse glyph field and pointer/touch ripples behind the lower stats. Interaction
does not alter the Alpine Dawn scene. Both animations respect reduced motion and
suspend in hidden tabs. The page has no branding header or playback controls.
The upstream scenes are bundled locally under the same MIT license; their comma
assignment statements are split into blocks for the project's lint rules.
