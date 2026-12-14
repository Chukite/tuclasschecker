# TU Class Check

Plan a semester at Thammasat University, compare sections, and see how your choices count toward graduation. TU Class Check works in Thai and English. You can build a timetable as a guest or sign in to keep a private plan across devices.

[Open the planner](https://tuclasscheck.chukite.me/) · [Student guide](https://tuclasscheck.chukite.me/how-to-use) · [Service status](https://tuclasscheck.betteruptime.com) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

**Planning a course does not register you for it.** Course details can change after the catalog is updated. Confirm meeting times, exams, available seats, and enrollment conditions with the university before registering.

## Contents

- [Plan a semester](#plan-a-semester) · [Share or import a plan](#share-or-import-a-plan) · [Track degree progress](#track-degree-progress)
- [Run locally](#run-locally) · [Set up Appwrite](#set-up-appwrite) · [Configure sign-in](#configure-sign-in)
- [Environment variables](#environment-variables) · [Administration](#administration) · [Deployment](#deployment)
- [Development and testing](#development-and-testing) · [Curriculum maintenance](#curriculum-maintenance) · [Troubleshooting](#troubleshooting)
- [Contributing](#contributing) · [Author and license](#author-and-license)

## Plan a semester

1. **Choose a year and term.** The planner starts with four study years and supports extended plans up to 20 years. Each year has two regular semesters and a summer term. The year in your plan is separate from the academic year of the published section.
2. **Find a course.** Search by course code, name, or section. Filter by academic year, semester, and campus. Signed-in students can save a preferred campus and override it for an individual search.
3. **Compare sections.** Review meeting times, rooms, instructors, credits, exam dates, and registration notes. The planner flags overlapping classes and exams and suggests alternative sections when they reduce class conflicts.
4. **Review the week.** Switch between hourly rows (07:00–23:00) and TU's 90-minute periods (08:00–21:30). Check credit totals by term, year, or full plan. Undo or redo up to 20 changes, including section changes and imports.
5. **Take the timetable with you.** Export the selected term as a PNG, PDF, or iCalendar file (`.ics`). To let someone open and edit a copy in TU Class Check, share a plan instead.

Guest plans save automatically in the current browser's `localStorage`. Export a seed before clearing site data or switching browsers. Guest and account plans use separate storage. Signing out restores the guest plan.

## Share or import a plan

Use **Copy Share Link** or **Copy Seed**. The importer accepts a raw seed, a wrapped code, or a full `/import#...` URL. It looks up current course details and previews duplicates, missing sections, changes to exemptions, and conflicts before you confirm.

- **Merge** keeps unrelated courses and exemptions. Review any courses that will move from planned to exempted.
- **Replace** uses the imported plan and resolved exemptions. Export your current plan first if you want a backup.

Seeds contain course references, sections, terms, and plan positions, with a limit of 84 courses and 24,000 characters. They exclude account details. The seed stays in the URL fragment, but anyone with the link can read the shared plan.

For compatibility, the importer reads `TUCC1` through `TUCC4`. Plans without exemptions use the shorter of `TUCC2` and `TUCC3`. The latter packs IDs and sections, shares repeated term data, and compresses only when smaller. `TUCC4` includes exemptions. Both newer formats include a checksum to detect damaged codes.

## Track degree progress

Sign in, choose a faculty and major in account settings, and select a pathway or concentration when offered. Open **Study Report** at `/study-report` and mark courses completed, in progress, or planned. The report uses the entire plan, regardless of the term open in the planner.

The bundled catalog covers 26 faculties and 163 program entries, including one reviewed addition to the 162-row inventory. Coverage varies by source.

- Where a curriculum publishes requirements, the report groups credits by category and lists available course codes, titles, and credits. Shared documents are filtered to the selected major.
- Where only group totals are available, assign courses to groups manually. Programs without a verified degree total link to their source and leave the total unspecified.
- Some pathways have different credit totals, including Architecture/Planning and TEP/TEPE. The UDDI course list comes from the 2025 offerings snapshot and is labeled as offerings.

Use your faculty's curriculum for your admission year to resolve discrepancies.

## Run locally

This is a Next.js 16 App Router application built with React 19, TypeScript, and Appwrite. For a local setup, use Git, Node.js 22 LTS, and pnpm 10.34.7 as pinned in [package.json](package.json). Python is only needed for selected curriculum maintenance scripts.

```bash
git clone https://github.com/Chukite/tuclasschecker.git
cd tuclasschecker
git switch dev
pnpm install --frozen-lockfile
```

If Corepack is installed, `corepack pnpm install --frozen-lockfile` uses the pinned package manager. You can run `pnpm test` before provisioning a database.

1. Copy [.env.example](.env.example) to `.env.local` using `cp .env.example .env.local` or `Copy-Item .env.example .env.local` in PowerShell.
2. Follow [Set up Appwrite](#set-up-appwrite) with a separate development project. The repository includes curriculum files but no live section database or production credentials.
3. Run `pnpm dev` and open [localhost:3000](http://localhost:3000). Restart the server after changing environment variables.

## Set up Appwrite

### 1. Create a project and database

Register `localhost` as a Web platform. Create a TablesDB database such as `tu_classes`. Set `APPWRITE_ENDPOINT` to the regional API endpoint ending in `/v1`, then set `APPWRITE_PROJECT_ID`, `APPWRITE_DATABASE_ID`, and a server-only `APPWRITE_API_KEY`.

Use a separate setup key for schema changes. The setup scripts need permission to manage tables, columns, indexes, and the rows they initialize. Switch back to a limited runtime key before serving requests. See [security and key scopes](docs/security.md#private-data-and-shared-limit-migration).

### 2. Supply the course catalog

Create `class_sections` or set `APPWRITE_TABLE_ID` to your table ID. The setup scripts below do not import registrar data. Use one row per offered section with a stable Appwrite row ID. Keep course codes and sections as strings to preserve leading zeros.

The [catalog reader](src/lib/course-catalog.ts) selects these columns. Define the full set even if some values are empty.

| Purpose | Columns |
| --- | --- |
| Numeric filters | `academic_year`, `semester`, `campus_id` |
| Course and section | `course_code`, `section`, `class_name`, `class_name_th`, `class_name_en`, `credits` |
| Meetings and exams | `study_time`, `test_time`, `campus_name`, `instructor` |
| Program and revision | `level_name`, `program`, `revision_code`, `version_year`, `course_details` |
| Status and notes | `class_status`, `class_status_description`, `class_set`, `class_set_description`, `quota_flag`, `class_note` |
| Numeric metadata | `reserve`, `fee_adjustment`, `capacity`, `enrolled`, `available` |

For a local smoke test, use a fictional row with `course_code` = `TU101`, `section` = `001`, `academic_year` = `2569`, `semester` = `1`, `campus_id` = `2`, and `study_time` = `MON 09:00-10:30 A101`. Fill in a display name and credits. After starting the server, open [the example course query](http://localhost:3000/api/courses?q=TU101&year=2569&semester=1&campusId=2) and look for that section in `courses`.

The [course API](src/app/api/courses/route.ts) accepts `q` (at least two characters), `year` (Buddhist Era, 2500–2700), `semester` (1–3), and optional `section`, `campusId`, and `suggest=1`. Campus IDs are 1 for Tha Prachan, 2 for Rangsit, 3 for Lampang, and 4 for Pattaya. Omit `campusId` to search all campuses.

### 3. Initialize private storage and public content

Check the project and database IDs first. Only the first command is read-only. The next two commands change the selected Appwrite project.

```bash
pnpm setup:security
pnpm setup:security --apply
pnpm setup:content-tables
```

- On a new database, `--apply` creates `user_schedules` and private `security_state` storage, including 250 realtime slots. It also changes access controls on an existing schedule table. Review the [migration steps](docs/security.md#private-data-and-shared-limit-migration) before applying it to an existing installation.
- The private schedule table has no browser permissions and row security disabled. Its required fields are encrypted long text `schedule`, integers `active_plan_year` (1–20) and `active_plan_term` (1–3), and `language` (two characters). The server derives ownership from the verified account at `/api/schedule`.
- The content script provisions notifications, supporter acknowledgements, and site settings. See [table schemas and permissions](docs/admin-content-setup.md) for existing deployments.
- Restore the runtime key. It needs table metadata reads, row reads and writes, and transaction reads and writes for the enabled services. Keep schema administration separate.

## Configure sign-in

Set `NEXT_PUBLIC_APPWRITE_ENDPOINT` and `NEXT_PUBLIC_APPWRITE_PROJECT_ID` for the same project as the server. Set `NEXT_PUBLIC_SITE_URL` to the site origin, such as `http://localhost:3000`. Register each deployed hostname as an Appwrite Web platform.

### Email and password

Enable email/password authentication. Test registration, verification at `/verify-email`, sign-in, and recovery at `/reset-password`. Appwrite sends recovery emails and supplies the user ID and temporary secret. Keep complete callback URLs out of logs and screenshots.

### Google sign-in

1. Configure a Web application OAuth client and add the redirect URI shown by the Appwrite Google provider. When migrating to a custom domain, keep the existing callback registered during the transition.
2. Allow the production JavaScript origin and local origins `http://localhost` and `http://localhost:3000`. Configure OpenID, email, and profile access.
3. Enable native sign-in in the Appwrite Google provider and add the same Web client ID. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` or let `/api/auth/google/config` resolve it from the provider redirect.
4. Test with a new account and a returning account. The browser obtains a Google ID token with a nonce and submits it to Appwrite. Keep Google client secrets out of the browser.

### Preferences and synchronization

Campus, timetable style, faculty, major, pathway, concentration, and course progress live in Appwrite account preferences. When updating preferences, merge with the latest `user.prefs` and retain the returned user in state. `account.updatePrefs` replaces the full object.

The planner loads saved schedules and waits about 2.5 seconds after edits before saving a changed snapshot. Realtime sync is off by default. Enabling it at build time adds device lease writes roughly every 20 seconds per open tab. Budget for these writes before enabling it.

## Environment variables

Start with [.env.example](.env.example). Values prefixed with `NEXT_PUBLIC_` can reach the browser and must be set before building. Keep API keys, webhooks, and token secrets in server-side settings. Replace example domains and IDs with your own.

| Settings | Purpose |
| --- | --- |
| `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY` | Server connection and credentials |
| `APPWRITE_DATABASE_ID`, `APPWRITE_TABLE_ID` | Course database and section table |
| `APPWRITE_NOTIFICATIONS_TABLE_ID`, `APPWRITE_DONOR_SHOUTOUTS_TABLE_ID`, `APPWRITE_SITE_SETTINGS_TABLE_ID` | Public content and maintenance settings |
| `APPWRITE_SECURITY_TABLE_ID` | Private security storage, separate from all content tables |
| `NEXT_PUBLIC_APPWRITE_ENDPOINT`, `NEXT_PUBLIC_APPWRITE_PROJECT_ID`, `NEXT_PUBLIC_SITE_URL` | Browser authentication and canonical site origin |
| `NEXT_PUBLIC_APPWRITE_DATABASE_ID`, `NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID` | Public identifiers retained for compatibility. `APPWRITE_SCHEDULE_TABLE_ID` overrides the schedule table server-side. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional Google Web client ID |
| `NEXT_PUBLIC_REALTIME_SYNC_ENABLED` | Set to `true` at build time to allow realtime synchronization |
| `APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY` | Temporary Vercel migration setting for an existing owner-access table |
| `ADMIN_EMAIL`, `ADMIN_USER_ID` | Administrator identity. Replace the example email and pin the intended account ID. |
| `DISCORD_FEEDBACK_WEBHOOK_URL`, `FEEDBACK_RATE_LIMIT_SECRET`, `RATE_LIMIT_SECRET` | Feedback delivery and server-side rate limiting |
| `TRUSTED_PROXY_SECRET`, `TRUSTED_CLIENT_IP_HEADER` | For an authenticated reverse proxy that overwrites both trusted headers |
| `NEXT_PUBLIC_STATUS_PAGE_URL` | External status page linked from `/stats` |
| `CLOUDFLARE_ANALYTICS_ENABLED`, `CLOUDFLARE_ANALYTICS_API_TOKEN`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_ANALYTICS_HOSTNAMES`, `CLOUDFLARE_ANALYTICS_CACHE_TTL_SECONDS` | Optional private traffic analytics. Disabled by default. |
| `CLOUDFLARE_WEB_ANALYTICS_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WEB_ANALYTICS_SITE_TAG`, `CLOUDFLARE_WEB_ANALYTICS_HOSTNAME` | Optional browser performance analytics |
| `TUCC_MCP_URL`, `TUCC_MCP_ISSUER`, `TUCC_MCP_INTROSPECTION_KEY` | Optional MCP resource URL, OAuth issuer, and server-only introspection key |

### Cache settings and database usage

| Variable | Default | Allowed range in seconds |
| --- | ---: | ---: |
| `APPWRITE_COURSE_CACHE_TTL_SECONDS` | 86,400 | 60–86,400 |
| `COURSE_API_CACHE_TTL_SECONDS` | 604,800 | 300–31,536,000 |
| `PUBLIC_CONTENT_CACHE_TTL_SECONDS` | 60 | 15–3,600 |

Course queries share cached results across users. Browsers can retain course responses for up to a day, and the CDN can serve previous results during revalidation or upstream errors. After a catalog refresh, check each cache layer before diagnosing missing data. Private plans and sessions stay outside the public course cache.

Autocomplete waits for four characters and a short pause before requesting up to 20 rows. Broad searches cap results at 80 rows and exact lookups at 500. Seed imports narrow the query by course, section, year, and semester. Content edits invalidate the application cache for affected public content.

## Administration

Use `/admin/login` with the verified, configured administrator account. The protected dashboard at `/admin` is absent from public navigation. Unauthorized requests receive a 404.

| Page | What it does |
| --- | --- |
| `/`, `/import`, `/study-report` | Plan courses, preview shared plans, and review progress |
| `/how-to-use`, `/update`, `/credit` | Tutorials, release highlights, and project credits |
| `/privacy`, `/terms` | Privacy and usage terms |
| `/stats` | Public statistics and a link to the independent status page |
| `/stastic` | Private traffic dashboard. The unusual spelling matches the implemented route. |
| `/admin` | Manage notices, supporter acknowledgements, maintenance settings, and schedule inspection |

Maintenance mode redirects the planner and import experience to an update notice and suspends normal course responses. Test both enabling and disabling it on a development deployment. Feedback goes through a server-side Discord relay.

See [admin and feedback setup](docs/admin-content-setup.md), [private analytics setup](docs/cloudflare-analytics-setup.md), and [status operations](docs/status-operations.md). The public status page runs separately from the app and requires no in-app database polling.

### Development branch features

**Planner insights and user inspection.** The Users view lists accounts even when they have no saved schedule. Read-only inspection requires `users.read`. Planner insights aggregate account preferences and saved plans into a daily snapshot. A refresh scans the full population in pages, so allow for database reads as the user base grows. See [quota and access details](docs/admin-content-setup.md#planner-insights-and-quota-budget).

**ChatGPT and Codex.** The optional [Model Context Protocol integration](docs/mcp-setup.md) lets verified students connect a synced plan at `/connect/ai`. A browser-only guest plan is unavailable to connected clients. The service stays disabled until all three MCP settings are configured.

- With `tucc.schedule.read`, a client can search courses, inspect a timetable, and review degree progress. Try asking “Which sections fit my Tuesday schedule without an exam conflict?”
- `tucc.schedule.write` also permits changes to the synced plan. The development editing endpoint at `/api/mcp/edit` requires its own authorization. Edits cannot register or drop university classes, change exemptions, or modify account settings.
- Review requested permissions before granting access. Disconnect at `/connect/ai`. Follow the [OAuth setup and testing instructions](docs/mcp-setup.md) for the exact issuer, audience, and separate introspection key.

## Deployment

The project uses `dev` for Vercel previews and `master` for Appwrite production. A fork needs its own hosting configuration, credentials, and authorized domains.

1. Set the deployment branch, Node.js runtime, and environment variables. Use `pnpm install --frozen-lockfile` and `pnpm build`. A self-hosted Node deployment starts with `pnpm start`. The API routes require a server runtime.
2. Review [vercel.json](vercel.json). The repository uses Singapore (`sin1`) and Fluid compute. It also enables a temporary compatibility flag on Vercel. For a new private schedule table, remove that override in your deployment configuration.
3. For an **existing shared legacy database only**, `pnpm setup:security --prepare` provisions shared security storage and preserves existing schedule permissions. Coordinate `--apply` with the production rollout, then remove the compatibility flag. Follow the [migration guide](docs/security.md#private-data-and-shared-limit-migration).
4. Use the regional Appwrite endpoint on the server. For browser authentication, configure a verified same-site API domain such as `https://api.example.org/v1` for `https://planner.example.org`. Test session persistence on Safari and iOS.
5. Complete the [release checks](docs/security.md#release-verification). Verify guest search, sign-in, recovery, account isolation, saving across devices, import preview, and admin access with test accounts.

## Development and testing

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run the Vitest suite once |
| `pnpm build` | Build the production application |
| `pnpm start` | Serve an existing production build |

Tests live beside source files as `*.test.ts` and `*.test.tsx`. To focus on timetable logic, run `pnpm exec vitest run src/lib/schedule.test.ts`. For interface changes, check Thai and English on desktop and mobile. For planner changes, test overlapping exams as well as overlapping classes.

| Directory | Contents |
| --- | --- |
| [src/app](src/app) | Pages, layouts, authentication callbacks, and [API routes](src/app/api) |
| [src/components](src/components) | Planner, report, import flow, account controls, and admin UI |
| [src/lib](src/lib) | Scheduling, conflict detection, sharing, persistence, and Appwrite clients |
| [src/data](src/data) | Generated curriculum catalogs, reviewed requirements, and release notes |
| [public](public) | Fonts, tutorial screenshots, and site assets |
| [scripts](scripts) | Database setup, curriculum extraction, audits, and performance tooling |
| [docs](docs) | Configuration, operations, source reviews, and design notes |

The `@/*` alias maps to `src/*`. When changing dependencies or [patches](patches), regenerate and commit `pnpm-lock.yaml` with the pinned pnpm version. See [performance checks](docs/performance.md) for additional benchmarks.

## Curriculum maintenance

The generated curriculum files are checked in. Regeneration requires an external inventory CSV and official source documents. The commands below assume those files are in a sibling directory named `TU Faculty`. Install `pypdf` in a Python virtual environment for the PDF extractors.

```bash
node scripts/generate-curriculum-catalog.mjs "../TU Faculty/TU-Faculty-Major-Inventory.csv" src/data/curriculum-catalog.json
python scripts/generate-curriculum-structure-groups.py "../TU Faculty"
python scripts/generate-curriculum-courses.py "../TU Faculty"
```

Review generated changes against the source documents. Check stable program IDs, major and pathway selection, and whether group totals reconcile with degree totals. Preserve missing codes and unavailable requirements as unknown. See the [curriculum audit](docs/curriculum-audit/README.md) for evidence and review procedures. Refreshing curricula does not populate the Appwrite section table.

## Troubleshooting

| Symptom | First checks |
| --- | --- |
| Search returns no courses | Check the actual section rows, Buddhist Era year, semester, and campus. Try the example query without `campusId`. |
| Search fails after setup | Check the server endpoint, runtime key, selected columns, and maintenance setting. Inspect server logs without printing credentials. |
| A changed course still looks old | Check the Appwrite, application, CDN, and browser cache lifetimes. |
| Sign-in succeeds but the session disappears | Confirm both endpoints use the same project, register the browser hostname, and check the same-site API domain. |
| Verification or recovery links fail | Confirm the callback host is registered and request a fresh email. Avoid sharing the link. |
| The wrong plan appears | Check whether you are viewing guest storage or a signed-in account. Reload after a remote edit when realtime sync is disabled. |
| The admin dashboard returns 404 | Sign in through `/admin/login`, then check email verification, administrator settings, and session expiry. |
| A build works locally but fails on the host | Match the pinned pnpm version, lockfile, patch files, and build-time public settings. |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request against `dev`. Reports and contributions in Thai or English are welcome. Use fictional student data in tests and screenshots. Report suspected vulnerabilities privately to the maintainer and follow the [security guide](docs/security.md). Codex instructions are in [AGENTS.md](AGENTS.md).

## Author and license

[Chukite](https://github.com/Chukite) created and maintains TU Class Check with development assistance from Codex.

The [MIT license](LICENSE) covers original project code. Third-party components retain their own terms, including the [ASCII component](src/components/ascii/LICENSE). Course and curriculum data, fonts, logos, and images are excluded from the code license. Check redistribution rights before publishing copies of those materials.
