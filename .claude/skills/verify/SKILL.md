# Verify tu-class-check changes

Next.js 16 App Router app (pnpm). Verify UI changes by driving the real app in
headless Chromium, not by running tests.

## Build & run

```bash
pnpm build          # production build (~1 min)
pnpm start &        # serves on http://localhost:3000
```

`pnpm dev` also works but the production server matches real streaming/prefetch
behavior, which matters for loading/Suspense verification.

## Drive with Playwright

No playwright in this repo. Use the global install:

```js
const { chromium } = require("/home/Fujii_Kaze/.npm-global/lib/node_modules/openclaw/node_modules/playwright-core");
const browser = await chromium.launch({
  executablePath: "/home/Fujii_Kaze/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome",
});
```

## Gotchas learned the hard way

- `/` is a **dynamic** route (proxy/middleware), so Next streams
  `app/loading.tsx` as the initial HTML and swaps the page in with an inline
  script. Loading with `javaScriptEnabled: false` freezes that fallback on
  screen — easiest way to screenshot it.
- To see `loading.tsx` during **client navigation**: abort requests with the
  `next-router-prefetch` header (kills the prefetch cache), throttle via CDP
  `Network.emulateNetworkConditions` (~20 KB/s), then click a `<Link>` (e.g.
  the back button on `/credit` links to `/`). Delaying the RSC response
  entirely does NOT work — the fallback arrives inside that same stream.
- Dark theme: seed `localStorage["tu-class-check-theme"] = "dark"` in
  `addInitScript`; an inline script in the root layout applies
  `data-theme="dark"` on `<html>` before paint.
- First visit shows the acknowledgement modal over the planner; a guest
  session also logs one 401 from Appwrite in the console. Both are normal.
- CSS-module class names keep their local name as a substring, so
  `[class*="bone"]`-style selectors work for counting elements.

## Flows worth driving

- Planner page pre-hydration (no-JS) vs hydrated handoff.
- Mobile viewport 390px: check `document.documentElement.scrollWidth <=
  clientWidth` — horizontal overflow has slipped in before.
- Timetable rendering after adding a course (needs the courses API up).
