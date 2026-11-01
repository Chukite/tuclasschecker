# Agent Guide

## Project at a glance

TU Class Check is a bilingual (Thai and English) course search and study-planning app for Thammasat University students. It searches course sections, builds term-by-term schedules, detects class and exam conflicts, supports shareable plan seeds, and tracks curriculum progress. Guest plans are saved in the browser; signed-in users can sync their private schedules across devices.

The app uses Next.js App Router, React, TypeScript, and pnpm. Appwrite provides course data, authentication, schedule sync, and content/admin APIs. Keep the Appwrite API key and other server secrets server-side; never expose them through `NEXT_PUBLIC_*` variables.

## Hosting and local development

- Development is hosted on Vercel.
- Production is hosted on Appwrite.
- The canonical local-development checkout is `E:\Chukite\tuclasschecker`. The developer normally runs the app locally from this folder.
- If a task is done in another Git worktree, bring the finished task changes back into `E:\Chukite\tuclasschecker` so they are available to the local development server. Check both worktrees first and preserve unrelated or uncommitted user changes; do not overwrite files wholesale.
- Run the local app with `pnpm dev` and open `http://localhost:3000`. Use `.env.example` as the reference for local configuration; keep actual credentials in ignored local env files.
- Before changing hosting or deployment configuration, inspect the current deployment files and docs (including `vercel.json`) and follow the requested environment target.

## Repository map

- `src/app/` — pages, layouts, and API routes.
- `src/components/` — planner, schedule import, study report, admin, and shared UI.
- `src/lib/` — schedule logic, Appwrite clients, auth, persistence, and other domain utilities.
- `src/data/` — curriculum and course catalog data.
- Tests are colocated with source files as `*.test.ts` or `*.test.tsx`.
- `docs/` — security, admin/content setup, and project-specific operational guidance.

TypeScript path alias `@/*` maps to `src/*`. Keep changes consistent with the existing modules and patterns, and consult the relevant docs before changing authentication, Appwrite permissions/schema, callbacks, or deployment behavior.

## Data freshness and UI copy

- Course and database content is not guaranteed to update in real time. Do not imply live updates or repeat “stale” labels throughout the UI. If delayed or fallback data needs to be disclosed, show one concise, contextual notice and use timestamps where useful.
- Seat availability can change before registration. Do not display live seat-availability counts such as “Seats left,” or label classes full/available based on cached counts. Direct users to official registration sources when they need current availability.

## Common commands

```bash
pnpm install
pnpm dev
pnpm lint
pnpm test
pnpm build
```

Use the checks relevant to the task and report which ones you ran. Do not commit credentials, `.env` files, generated build output, or unrelated workspace changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
