# `/update` Page Implementation Plan

**Intended implementer:** Luna  
**Project:** TU Class Check  
**Canonical checkout:** `E:\Chukite\tuclasschecker`  
**Prepared:** 2026-10-09  
**Status:** Updated locally on 2026-10-10; not deployed. Release version and publication date remain unconfirmed.

> The original implementation plan below is historical. The current `/update` design takes its cinematic direction from [OpenAI's Astra announcement](https://openai.com/index/gpt-6-astra/): a dark opening, split product typography, spacious feature stories, and expandable supporting notes. The WebGL spiral now gathers into the TU mark in 3 seconds, with continuing particle flow and a pinned scroll transition. Drag, arrow keys, pause, and replay remain available. The feature sections run eight-second product demonstrations using the app's actual React UI: a shared `GraduationCreditSummary`, `CurriculumChecklist`, and an inline `ScheduleSeedModal`. Credits count up, the worksheet pans through requirements, and the sharing interface transitions to its real import form. Demo data is calculated server-side from the local curriculum catalog. Playback pauses offscreen and in hidden tabs; reduced motion shows static UI. Thai/English and light/dark remain available. The screenshot panels and invented example widgets were removed.

This document is the implementation handoff for a new animated release page. Repository observations reflect the local checkout inspected on the date above; recheck the relevant files before implementation.

## 1. Define the page's purpose

Create a public `/update` page that explains the latest TU Class Check improvements through an animated landing page.

The page should let students:

- Understand the main changes within the first screen.
- See short visual demonstrations of the improvements.
- Read smaller changes without watching an animation.
- Open the planner or a highlighted feature.

The central design idea is **a study plan coming into focus**. Course cards, timetable blocks, and progress indicators become the visual language of the page. The main animation should demonstrate the product's benefits.

## 2. Follow the existing project

Work in `E:\Chukite\tuclasschecker` and follow [AGENTS.md](../AGENTS.md).

The repository currently uses Next.js App Router, React, TypeScript, CSS Modules, and Lucide icons. It already provides:

| Existing resource | How Luna should use it |
|---|---|
| [globals.css](../src/app/globals.css) | Reuse theme colors, fonts, easing, and motion durations. |
| [Motion.tsx](../src/components/Motion.tsx) | Reuse `useMotionScene` for section reveals. |
| [ScrollMorphHeader.tsx](../src/components/ScrollMorphHeader.tsx) | Reuse the existing collapsing navigation behavior. |
| [ThemeToggle.tsx](../src/components/ThemeToggle.tsx) | Provide the existing light/dark control. |
| [schedule-storage.ts](../src/lib/schedule-storage.ts) | Follow the existing owner-scoped language preference. |

There are many existing uncommitted changes, including shared UI and animation files. Inspect the current status before implementation and preserve those changes. Apply small edits to existing files.

Use native CSS animations, `IntersectionObserver`, and browser animation APIs. The planned effects do not require another animation package.

## 3. Establish accurate release content

The exact release notes, version, and publication date have not been supplied.

Create a small typed content module so release information is easy to edit independently of the animation code. Each release should support:

| Field | Purpose |
|---|---|
| `id` | Stable internal identifier. |
| `version?` | Optional confirmed release version. |
| `publishedAt?` | Optional confirmed date in ISO format. |
| `title` | Thai and English release heading. |
| `summary` | Thai and English introduction. |
| `highlights` | Main feature stories and their destinations. |
| `changes` | Smaller improvements and fixes. |

Each highlight should contain a stable ID, bilingual title, description, two or three concrete benefits, an optional destination, and a preview type such as `report`, `curriculum`, or `sharing`.

The current repository supports these potential subjects:

- Study Report and graduation progress.
- Curriculum requirements and course coverage.
- Sharing plans, including exempted courses.
- Timetable options, planning controls, and account sync.

These are **candidate subjects**. Their presence in the code does not establish that they are new in this release. Use confirmed release information where available. Otherwise, label them "Highlights" and omit claims about when they launched.

Do not derive a public release version from the current `package.json` version. Omit missing version/date fields cleanly.

## 4. Build this page structure

Use the following layout as the implementation target:

```text
┌───────────────────────────────────────────────────────────┐
│ TU Class Check       Back to planner     Theme    TH / EN │
├───────────────────────────────────────────────────────────┤
│ WHAT'S NEW                                                │
│                                                           │
│ Large release headline       Animated study-plan preview  │
│ Short introduction           Course cards → timetable     │
│                                                           │
│ [Explore the update ↓]        [Open planner ↗]             │
├───────────────────────────────────────────────────────────┤
│ Short links to the main release highlights                 │
├───────────────────────────────────────────────────────────┤
│ Highlight description        Sticky feature preview       │
│ Benefits + feature link      Changes with active chapter   │
│                                                           │
│ Next highlight description                                │
│ Benefits + feature link                                   │
│                                                           │
│ Final highlight description                               │
│ Benefits + feature link                                   │
├───────────────────────────────────────────────────────────┤
│ Other improvements                                        │
│ Clear, compact release notes                              │
├───────────────────────────────────────────────────────────┤
│ Final invitation to try the update                        │
│ [Open planner]                                            │
│ Footer links                                              │
└───────────────────────────────────────────────────────────┘
```

Implement the individual areas as follows:

- **Header:** Existing logo/wordmark, planner link, theme control, and language control. Keep the navigation compact.
- **Hero:** One H1, a short release summary, two actions, and a large animated product illustration. A safe fallback title is "What's new in TU Class Check."
- **Highlight links:** Short anchor links that help users jump directly to a feature.
- **Feature showcase:** Up to three substantial feature stories. Each explains an actual improvement and includes a useful destination when one exists.
- **Other improvements:** A readable list grouped under "New," "Improved," or "Fixed" only when those categories are accurate. Hide empty categories.
- **Closing action:** A clear link to `/`, or the main highlighted feature where appropriate.
- **Footer:** Existing credit, terms, and privacy destinations.

Avoid repeating the complete feature description in both summary cards and the showcase. The summary links should remain short.

## 5. Apply a specific visual direction

Use the current TU palette through CSS variables:

| Role | Existing token | Light-theme reference |
|---|---|---|
| Main accent | `--tu-red` | `#a61d3f` |
| Background | `--paper` | `#f4f5f2` |
| Preview/card surface | `--surface` | `#ffffff` |
| Main text | `--ink` | `#17201d` |
| Secondary text | `--muted` | `#68716d` |
| Dividers | `--line` | `#dfe3df` |

Reference the variables in the implementation so the existing dark theme works.

Typography:

- Use **Thammasat Bold** for the hero and major headings.
- Use **Noto Sans Thai** for descriptions and readable interface text.
- Use tabular numerals for example credits and times.
- Reuse the locally hosted fonts.

Starting layout values:

- Maximum content width: approximately `1200px`.
- Horizontal padding: `20px` on phones, `32px` on tablets, `48px` on large screens.
- Section spacing: roughly `64px` on phones and `112px` on desktop.
- Hero heading: responsive `clamp()` sizing, approximately `44–88px`.
- Body text: `16–18px`, with comfortable Thai line height.
- Preview radius: approximately `24px`, with a restrained border and shadow.

Give the product preview the strongest visual treatment. Keep release notes and surrounding controls quiet enough to read comfortably.

## 6. Choreograph the hero animation

Create one coordinated entrance sequence lasting approximately **1.4–1.8 seconds**.

| Timing | Action |
|---|---|
| `0–200ms` | Eyebrow and release information appear. |
| `100–650ms` | Headline lines enter with a short upward movement. |
| `250–750ms` | Summary and actions appear. |
| `350–950ms` | Product preview rises slightly and settles from about `0.97` scale. |
| `500–1200ms` | Three example course cards move into timetable positions. |
| `1000–1500ms` | A status label appears, completing the demonstration. |

Implementation details:

- Use `--ease-out` for most movement.
- Reserve `--ease-spring` for a small finishing movement.
- Animate nested wrappers where entrance and card movement affect the same object.
- Keep headline movement around `16–24px`.
- Animate complete lines or words; do not split Thai into individual characters.
- Keep the CTA usable during the sequence.
- Reserve the preview's dimensions before animation begins.
- Finish in a stable composition.

Add a small, accessible "Replay preview" button if replay is useful. The sequence should run once automatically and replay only on request.

## 7. Make the feature showcase the signature interaction

On wide screens, use a sticky preview beside vertically arranged feature descriptions.

As a description reaches the reading area, the preview changes to match it. Native scrolling controls the experience; users remain free to move through the page at any speed.

Suggested scenes, subject to confirmed release content:

| Scene | Visual demonstration |
|---|---|
| Study Report | A compact report appears, followed by completed, current, and planned credit segments. |
| Curriculum | Requirement groups expand into view, with completed and remaining items clearly distinguished. |
| Sharing | An example plan becomes a share card, then a readable import preview. |

Implementation requirements:

- Use `IntersectionObserver` to select the active chapter.
- Update React state only when the active chapter changes.
- Make selection work when scrolling upward as well as downward.
- Transition previews with approximately `320–480ms` opacity and small transform changes.
- Keep the preview container at a stable size.
- Keep preview panels decorative; place actual links and controls in the readable content.
- Prevent inactive panels from intercepting pointer events.
- Use local example fixtures rather than loading the real planner.

Every preview must include a visible "Example plan" label. Example numbers must agree with the illustrated totals and remain separate from the visitor's actual information.

For a small progress ring, animating SVG `stroke-dashoffset` is acceptable. Keep accompanying numbers and labels readable throughout.

On phones, put a static or briefly animated preview directly below each description. Avoid compressing the desktop sticky composition into a narrow column.

## 8. Specify the remaining motion

| Element | Motion | Target duration |
|---|---|---|
| Section entrance | Opacity plus `16–22px` upward movement | `560–680ms` |
| Related items | Small stagger between siblings | `60–90ms` |
| Buttons | Color change, arrow movement, subtle press | `160–240ms` |
| Feature links | Small icon or underline response | `160–240ms` |
| Closing section | One coordinated reveal | About `560ms` |

Reuse `useMotionScene`, but define the reveal CSS inside the new page's CSS Module. Its existing reveal styles belong to the planner stylesheet and will not automatically apply to this page.

Content must be visible by default. Apply hidden reveal states only after the observer has initialized. Include a `:focus-within` override so keyboard navigation immediately exposes any pending section.

Avoid continuous decorative loops. Most motion should happen when the page opens, a feature becomes relevant, or the user interacts.

## 9. Implement the route and components

Use this file structure:

| File | Responsibility |
|---|---|
| `src/app/update/page.tsx` | Server route, metadata, selecting release content, rendering the page. |
| `src/components/UpdatePage.tsx` | Page composition, language control, header, hero, release notes, and footer. |
| `src/components/UpdateShowcase.tsx` | Feature chapters, observer lifecycle, and example previews. |
| `src/components/UpdatePage.module.css` | Page styles, responsive layout, animation, and reduced-motion overrides. |
| `src/data/updates.ts` | Typed bilingual release content and small example fixtures. |

Keep `page.tsx` as a Server Component. Add client boundaries to the interactive components.

Provide:

- A descriptive page title.
- A release-focused description.
- Canonical `/update` metadata.
- Appropriate Open Graph title and description, using the existing site image initially.

Keep `/update` publicly accessible, including during maintenance, because it is an informational page. The separate `/under-update` route already serves the maintenance screen.

The root layout already handles request rendering and CSP nonces. Follow that setup. The new route should require no hosting or security-policy changes.

## 10. Handle language, navigation, and accessibility

Default to Thai, then restore the saved language after mounting.

Follow the existing preference lookup: active owner's language, guest language, then legacy fallback. Catch storage errors and retain a usable page.

When the user explicitly changes language, update the language preference without writing a schedule snapshot or triggering account sync.

Translate all visible copy, including:

- Navigation and actions.
- Feature descriptions.
- Preview labels.
- Release categories.
- Replay controls and accessible names.

Set `lang` on the page wrapper.

For navigation, add a small bilingual "What's new / มีอะไรใหม่" link to the existing planner footer in [Planner.tsx](../src/components/Planner.tsx). Use the existing footer link styling.

Accessibility requirements:

- One H1 and a logical heading order.
- Semantic links for navigation and buttons for actions.
- Visible keyboard focus and comfortable touch targets.
- Sticky-header offsets for anchor destinations.
- Decorative icons hidden from assistive technology.
- Text labels accompanying status colors.
- No screen-reader announcements for decorative animation frames.
- Main content and destinations available if JavaScript fails.

Respect `prefers-reduced-motion` in both CSS and JavaScript. Show settled hero artwork, switch feature scenes immediately, and remove translation, scaling, and drawing animations. React to preference changes while the page is open.

## 11. Build in this order

1. **Inspect the current checkout.** Read relevant files again, record existing changes, and confirm that `/update` has not been added by another task.
2. **Prepare the content module.** Establish bilingual copy and accurate highlights. Keep optional release fields optional.
3. **Build the static page.** Finish the route, metadata, sections, links, and desktop/mobile layouts.
4. **Create the example artwork.** Make each preview understandable in its settled state.
5. **Add the hero sequence.** Tune timing, movement, and the final composition.
6. **Add the chapter interaction.** Implement desktop sticky behavior and mobile inline previews.
7. **Add supporting motion.** Apply reveals and interaction feedback consistently.
8. **Complete language, theme, and reduced-motion behavior.**
9. **Add the planner footer link.**
10. **Verify and make a final visual pass.** Adjust typography, spacing, preview scale, and animation timing from the rendered page.

Finish each stage before adding more effects. The static composition needs to work before motion is layered onto it.

## 12. Verify against these acceptance criteria

After implementation, run:

```powershell
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

If shared behavioral code changes, run the relevant existing tests. Report unrelated failures separately.

Inspect the page at approximately `375px`, `768px`, `1024px`, and `1440px`, covering Thai/English and light/dark themes. Also check a short landscape viewport.

Completion requires:

- `/update` opens directly and after refresh.
- The main improvements are understandable from the first screen.
- The hero contains a coordinated product demonstration.
- The showcase follows scrolling correctly in both directions.
- Mobile previews remain readable without horizontal overflow.
- Actions lead to valid existing routes.
- Reduced motion produces a complete, settled experience.
- Keyboard focus remains visible.
- Slow loading or failed JavaScript leaves the release content readable.
- Animation causes no unexpected layout jumps.
- The page does not fetch private schedules or import large curriculum datasets.
- No observers, animation frames, or listeners remain after navigation.
- No unconfirmed release claims or development placeholders are published.

Luna's final delivery should identify the new files, describe the main animations, report the checks performed, and call out any release details that still need editorial confirmation.
