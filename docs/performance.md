# Performance verification

Measured on 13 October 2026 against a local production build of the working checkout. The baseline includes the existing uncommitted work. Its acknowledgement-dialog type error was repaired before measuring; the rest of the baseline was unchanged.

The table records the first pass: combined sizes of the unique JavaScript files referenced by each page's initial HTML, including the framework. kB means 1,000 bytes. Gzip is a compression estimate, not an observed network transfer or a page-speed score. Deferred features and authenticated curriculum requests are measured separately from initial page scripts. The second pass is documented below.

| Page | Initial JS before (kB) | Initial JS after (kB) | Gzip before (kB) | Gzip after (kB) |
| --- | ---: | ---: | ---: | ---: |
| Planner `/` | 10,614.7 | 1,049.6 | 1,150.8 | 310.1 |
| Study report | 10,286.0 | 863.3 | 1,059.1 | 257.9 |
| Import | 10,213.2 | 911.1 | 1,048.6 | 275.9 |
| How to use | 10,481.0 | 1,197.3 | 1,115.2 | 349.3 |
| Credit | 743.7 | 772.9 | 228.6 | 239.0 |
| Statistics | 708.8 | 708.8 | 218.3 | 218.4 |
| Updates | 867.2 | 867.4 | 263.7 | 264.4 |
| Terms | 752.0 | 752.0 | 229.4 | 229.4 |
| Privacy | 752.0 | 752.0 | 229.4 | 229.4 |
| Reset password | 10,163.4 | 861.3 | 1,029.1 | 256.6 |
| Verify email | 10,138.6 | 836.5 | 1,025.0 | 252.3 |
| Admin login | 685.7 | 685.7 | 208.1 | 208.2 |
| Admin statistics `/stastic` | 10,170.7 | 868.7 | 1,030.9 | 258.8 |

The planner's initial JavaScript fell **90.1%**, with a **73.1%** reduction in the gzip estimate. Routes that did not previously include the curriculum data have similar sizes; shared chunk allocation causes small increases on some routes. This is not a claim that every page loads 90% faster. Hosting, connection speed, fonts, and account-service response times still affect real load times.

## Changes

- The full curriculum catalog and its source JSON are server-only. Type-only imports remain safe; client calculations use `curriculum-progress.ts` and storage normalization uses `course-code.ts`. Next's server-only guard prevents accidentally bundling the catalog again.
- Public curriculum responses are generated during the production build and cached independently of private schedules. The profile selector catalog is **196.6 kB** before compression. A report requests only the selected program; the computer-engineering example is **200.9 kB** before compression. These endpoints do not call Appwrite or contain account data.
- Concurrent catalog/program requests share a promise. Failed requests can be retried, and an older program response cannot replace a newer selection. Account settings request only selector metadata; guests and signed-out reports request no curriculum data.
- Sharing, feedback, and help dialogs load when first opened and stay mounted for their closing animations. The required acknowledgement dialog remains in the initial code. This follows [Next.js lazy-loading guidance](https://nextjs.org/docs/app/guides/lazy-loading).
- Stable callbacks and memoized course cards/timetables avoid redrawing unchanged schedule content during search input. Graduation calculations are memoized and skipped in account settings. Public demonstration calculations are reused across server requests.

The nonce-based CSP, authentication, private schedule storage, hosting configuration, and course-data cache policies remain in place.

## Repeat the checks

```powershell
pnpm build
pnpm exec next start --hostname 127.0.0.1 --port 3100
```

In another terminal:

```powershell
node scripts/check-performance.mjs http://127.0.0.1:3100
pnpm test
pnpm lint
```

The performance check fails if any measured page exceeds **1.5 MB** of initial JavaScript or **450 kB** estimated gzip, if selector metadata exceeds **250 kB** or is not publicly cacheable, or if the preloaded heading font is missing or exceeds **30 kB**. Run it with maintenance mode disabled against `next start`; development bundles are not comparable. An optional third argument saves a JSON report.

Validation completed: production build, TypeScript, **765 passing tests**, lint with six existing warnings, whitespace checks, and browser checks at 390px and 1440px. Browser checks used mock accounts and read-only test data to exercise search, timetable updates, sharing/import, help, feedback, signed-out reports, selected-program loading, and account selectors without writing to a real account.

## Second pass: loading, calculations, and idle work

This pass compares against the already optimized first pass, using the same local production server and mock account data.

| Check | First pass | Second pass | Method |
| --- | ---: | ---: | --- |
| Section recommendations | 107.8 ms | 2.6 ms | Median of 15 runs, 16 courses, 40 alternatives each; recommendations match complete recalculation |
| Saved-plan report usable | 3,031 ms | 960 ms | Median of three fresh browser contexts, with a simulated 2,000 ms cloud-schedule delay |
| Heading font file | 47,636 bytes | 22,056 bytes | WOFF2 conversion preserving all 223 glyphs; Thai/Latin rendered pixels and advances match |
| Idle scrolling-library frames | 180 | 0 | 1.5 seconds on the updates page, motion enabled, same browser/display |
| Updates initial JavaScript | 867.4 kB | 849.1 kB | Same initial-script measurement as above |

These are controlled local measurements rather than deployed Core Web Vitals. Other page animations intentionally remain active when visible. Font rendering and cold-start timings vary with browser scheduling, so no overall LCP speed claim is made.

The report validates the account before showing a usable local plan. It checks for newer cloud data in the background and preloads curriculum data and display code together. Devices without a local plan wait for cloud sync instead of showing misleading zero-credit totals. A delayed sync cannot restore report content after sign-out.

Section recommendations reuse the unchanged timetable's conflicts and compare each candidate only with the other classes. Search time/day filters reuse parsed meetings, and general-education search reuses indexed bilingual course and area names. Recommendations use teaching times rather than cached seat availability; tied alternatives are ordered by section number. Registration availability must still be checked with the university.

The updates page loads its smooth-scrolling enhancement only when motion is enabled. Its frame loop runs during interpolation, stops when idle or hidden, and excludes idle gaps from its clock so the next scroll does not jump. Wheel scrolling, anchor navigation, and changes to reduced-motion preferences were verified in the browser. Repeated focus events share in-progress public-content and session checks.

Testing also exposed and fixed a parser bug: whitespace after a roomless meeting could consume the following line, hiding another class and its conflicts. Tests now cover those meeting lines and comparison with complete timetable recalculation across 30 varied plans.

Validation: **779 passing tests**, production build, lint with the same six existing warnings, all 13 page budgets, phone/desktop browser checks, and identical Thai/Latin font rendering. No real account writes or hosting changes were performed.

Reproduce the calculation benchmark with:

```powershell
node scripts/benchmark-section-recommendations.mjs
```

Regenerate the compressed font when its TTF source changes with `scripts/compress-heading-font.py`, using `fonttools[woff]==4.60.1`. The conversion tool is only needed for regeneration and is not an application dependency. The single shared heading font is preloaded; language-specific body subsets keep their existing Unicode selection. See [font loading guidance](https://web.dev/articles/font-best-practices) and [React's discussion of request waterfalls](https://react.dev/reference/react/useEffect#what-are-good-alternatives-to-data-fetching-in-effects).
