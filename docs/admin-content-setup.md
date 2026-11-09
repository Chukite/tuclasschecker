# Admin content, supporter, notification, and feedback setup

This feature keeps all Appwrite content-table reads and writes behind Next.js route handlers. Browser clients do not receive the Appwrite API key, Discord webhook, administrator allowlist, audit fields, or general table permissions.

## Required environment variables

```env
# Server-side administrator authorization (server only)
ADMIN_EMAIL=admin@example.com
ADMIN_USER_ID=

# Discord secret (server only)
DISCORD_FEEDBACK_WEBHOOK_URL=https://discord.com/api/webhooks/...

# Optional secret used to pseudonymize feedback rate-limit identifiers
FEEDBACK_RATE_LIMIT_SECRET=generate-a-long-random-value

# Appwrite server integration (APPWRITE_API_KEY is secret)
APPWRITE_ENDPOINT=https://sgp.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=...
APPWRITE_API_KEY=...
PUBLIC_CONTENT_CACHE_TTL_SECONDS=60
APPWRITE_DATABASE_ID=tu_classes
APPWRITE_NOTIFICATIONS_TABLE_ID=site_notifications
APPWRITE_DONOR_SHOUTOUTS_TABLE_ID=donor_shoutouts
APPWRITE_SITE_SETTINGS_TABLE_ID=site_settings
```

`ADMIN_EMAIL`, `ADMIN_USER_ID`, `APPWRITE_API_KEY`, `DISCORD_FEEDBACK_WEBHOOK_URL`, and `FEEDBACK_RATE_LIMIT_SECRET` must never use a `NEXT_PUBLIC_` prefix. The endpoint and project ID are also used by the existing Appwrite browser client and are not credentials; the API key and webhook URL are secrets.

## Appwrite authentication setup

1. Enable Email/Password authentication.
2. Add the production hostname and local development hostname as Web platforms.
3. Allow the verification callback URL `/verify-email` for those registered hostnames. Signup now sends an Appwrite verification email and the callback completes `updateVerification` in the browser.
4. Create or identify the administrator Appwrite account, verify its email, and set `ADMIN_EMAIL` to its normalized email.
5. Recommended: copy the stable Appwrite user `$id` into `ADMIN_USER_ID`. When configured, both the verified email and user ID must match.
6. The admin opens `/admin`. Without a valid short-lived HttpOnly admin cookie, the page shows the existing sign-in form; protected admin APIs conceal unauthorized access with a 404 response.

Appwrite JWTs are generated from an existing browser session, exchanged through `/api/admin/session`, and revalidated against `GET /account` on every protected page/API request. The admin dashboard refreshes the JWT periodically. Logging out or expiration invalidates access.

The private Cloudflare statistics dashboard uses the same admin session at `/stastic`. Configure its read-only server credentials and hostname scope using [Cloudflare website statistics setup](./cloudflare-analytics-setup.md). The statistics route does not expose Cloudflare credentials or raw analytics API responses to the browser.

The content and settings tables can be created idempotently from the schema below with `pnpm setup:content-tables`. The script reads server credentials from the environment or `.env.local`, never prints them, enforces row security with an empty client permission list, and waits for each schema resource to become available.

## `site_notifications` table

Create the table with **Row security enabled** and no table-level permissions for `Any`, `Guests`, or `Users`.

| Column | Type | Required | Notes |
| --- | --- | --- | --- |
| `title_th` | varchar(160) | yes | Thai title |
| `title_en` | varchar(160) | no | English title |
| `body_th` | longtext | yes | Thai body |
| `body_en` | longtext | no | English body |
| `severity` | enum | yes | `info`, `success`, `warning`, `critical` |
| `placement` | enum | yes | `banner`, `notification-center` |
| `is_published` | boolean | yes | no default required |
| `is_dismissible` | boolean | yes | no default required |
| `starts_at` | datetime | no | ISO date/time |
| `ends_at` | datetime | no | ISO date/time |
| `created_by` | varchar(36) | yes | internal Appwrite user ID |
| `updated_by` | varchar(36) | yes | internal Appwrite user ID |

Add a key index on `is_published`. Appwrite's `$createdAt` and `$updatedAt` fields provide record timestamps.

## `donor_shoutouts` table

Create the table with **Row security enabled** and no table-level permissions for `Any`, `Guests`, or `Users`.

| Column | Type | Required | Notes |
| --- | --- | --- | --- |
| `display_name` | varchar(100) | yes | consented public name or internal name when anonymous |
| `message` | longtext | no | public message; suppressed when anonymous |
| `donation_label` | varchar(100) | no | public label, never a required amount |
| `donated_at` | datetime | no | optional donation date |
| `is_anonymous` | boolean | yes | public API replaces the name and suppresses the message |
| `is_published` | boolean | yes | draft/public state |
| `display_order` | integer | yes | lower values appear first; range `-10000..10000` |
| `created_by` | varchar(36) | yes | internal Appwrite user ID |
| `updated_by` | varchar(36) | yes | internal Appwrite user ID |

Add a key index on `is_published`. Sorting by `display_order` is completed on the server after the filtered read.

## `site_settings` table

Create the table with **Row security enabled** and no table-level permissions. The update-mode API creates a singleton row with ID `maintenance` the first time an administrator uses the switch.

| Column | Type | Required | Notes |
| --- | --- | --- | --- |
| `enabled` | boolean | yes | When true, the planner and shared-plan import redirect to `/under-update` |
| `message` | varchar(500) | no | Optional text shown on `/under-update`; blank uses the built-in notice |
| `created_by` | varchar(36) | yes | Appwrite user ID that first initialized the setting |
| `updated_by` | varchar(36) | yes | Appwrite user ID that last changed the setting |

No index is needed because the server reads the fixed row ID directly. The public status read exposes `enabled`, the optional message, and the Appwrite update timestamp; audit IDs remain admin-only. Add the optional column before deploying this feature with `node --env-file=<environment-file> scripts/add-maintenance-message-column.mjs` for each Appwrite environment. Fresh installations can continue using `pnpm setup:content-tables`.

## Permissions and API key

- Leave all content and settings tables without client table permissions. Rows are created with an explicit empty permission list.
- Grant the server API key the database/table/row scopes needed by the existing app and `users.read` for the administrator's user directory and inspection. No user-write, session-write, or impersonation scope is needed for inspection.
- Public users read sanitized DTOs only through `/api/public/notifications` and `/api/public/donor-shoutouts`.
- Successful public reads use a short shared cache (60 seconds by default, configurable from 15 to 3600 seconds) and select only public columns. Admin mutations expire the matching Next.js data-cache tag immediately; upstream-error fallbacks remain `no-store`.
- Admin reads and mutations use `/api/admin/*`; every handler calls `requireAdmin()` independently before touching Appwrite.
- Audit values are Appwrite user IDs and are removed from public responses.
- The dashboard's combined `/api/admin/content` read authorizes once and loads update mode, notifications, and supporters in parallel. Reordering writes only records whose `display_order` changed.

## Planner insights and quota budget

The default dashboard includes course popularity, saved faculty and program selections, campus, study year, planning terms, planner language, and a 14-day chart of each plan's latest save date. It includes **every registered account and every saved cloud schedule** created through the start of the snapshot, without sampling or population limits. Accounts without a saved cloud plan still contribute to all profile charts. It is a snapshot of server-saved data, not an enrollment report or a record of every edit. Guests and unsynced browser plans are excluded.

`GET /api/admin/planner-analytics` repeats `requireAdmin()` before every read, including cache hits, and sends `Cache-Control: private, no-store` on successes and errors. The server caches only aggregate counts, chart labels and timestamps in the Next.js Data Cache for 24 hours. Raw accounts, credentials, preferences, user IDs and schedule payloads are never placed in that cache or returned by this API. The cache scope includes the Appwrite endpoint, project, database, schedule table and a credential digest so environments and key rotations do not reuse each other's snapshots. No additional environment variables, tables, indexes or write scopes are required.

Complete coverage and quota conservation:

- Read **all schedule rows** once per snapshot, in pages of 25 to keep large multi-term plan responses small. Only schedule payloads, IDs, language and update timestamps are selected; there are **no course catalog reads and no database writes**.
- List **all Auth accounts** in pages of 100, using preferences included by the Users API. There are no individual profile, session or preference requests.
- Both scans use stable ID ordering and cursor pagination until their terminal page. Appwrite's reported `total` is not used as a stopping condition, so a capped count cannot silently omit older users. A shared creation-time cutoff excludes accounts and plans created after collection began; preferences and plan contents reflect their values when each page was read, rather than an atomic cross-service transaction.
- Pages are aggregated immediately; raw schedule payloads and account preferences are not retained across the whole population. Only aggregate maps and deduplication IDs remain in memory during collection, and only the final aggregate enters the shared cache. Invalid/repeated pages or a failed source cancel the sibling scan and fail the build; an incomplete population is never cached as complete. Failed builds, including background renewals, back off for five minutes in that server process.
- Concurrent requests in one server process share the same pending build. There is no polling, cache-bypass query or per-edit tracking.
- Refreshing or reopening the dashboard reuses the daily snapshot. Expanding a ranking and opening the daily-count table use data already in the browser. Next.js can serve the previous snapshot while renewing it; the displayed generation and next-eligible timestamps show its actual age.

With one successful build per day and `N` saved schedules, the schedule portion uses approximately **`N` estimated database row reads per snapshot, or `30 × N` over 30 days per cache scope**, plus Auth account objects read separately. For example, 1,000 saved schedules imply about 30,000 database row reads over 30 daily builds (6% of the documented 500,000-read Free-plan allowance). These are application estimates, not Appwrite billed-usage counters. Cache eviction, deployment or region boundaries and failed rebuilds can add reads. Complete population coverage requires reading the complete population when rebuilding; opening or refreshing the dashboard within the cache window adds no analytics schedule reads. Selecting fewer columns saves response size, not row operations.

The UI states complete population coverage, account and plan counts, and the snapshot timestamp. The all-user implementation uses a new cache version, so older sampled snapshots cannot be reused. Faculty/program percentages include missing selections in the denominator and preserve unrecognized IDs without inferring a student's faculty from course codes. A student counts once per normalized course code across sections and years; course-and-term selections and term coverage are counted separately. Exemptions are excluded, unreadable plans are disclosed, and timestamps use Asia/Bangkok.

## User inspection

Open **Users** in `/admin` to browse every Appwrite Auth account, including accounts without a cloud schedule. Search by name, email, phone, or exact user ID, and page through results in groups of 25. Existing user/course schedule searches also open the full inspector.

The read-only inspector provides:

- All account metadata, verification flags, labels, contact information, registration/access timestamps, and security status returned by Appwrite.
- Every persisted account preference, including academic profile, course progress, academic history, group assignments, and display/sync preferences. Unknown preference fields remain inspectable.
- A visible academic-profile summary resolves saved faculty, major/program, campus, pathway and focus IDs to the catalog's Thai/English names. It also shows the saved study year and term. Missing choices say "Not provided"; unrecognized IDs remain visible without guessing the student's selection. The complete original preferences remain available below.
- The complete saved cloud row and decoded schedule payload, including exemptions, original course/term data and additional fields, alongside the existing timetable and conflict viewer. Malformed saved plans remain visible with a parsing notice.
- Sessions (device/browser/OS, IP, location, provider, timestamps and MFA metadata), linked identities, memberships, messaging targets, MFA factors, passkeys and sync device details. Production sync inspection includes the user's persisted lease and its slot only while that slot still belongs to the user; local development shows the current server's in-memory devices. Each section loads when opened; lists are paginated without silently limiting inspection to the first page.
- User activity logs when supported by the configured Appwrite version. Some Cloud versions no longer expose `/users/{userId}/logs`; an unavailable notice distinguishes that condition from an empty log list. Consult Appwrite Console activity for logs unavailable through the server API.

`/api/admin/users` and `/api/admin/users/[userId]` repeat administrator authorization on every read and send `Cache-Control: private, no-store`, including errors. Resource names and IDs are validated server-side. Identities are filtered by the inspected user ID. Credentials such as password hashes, session secrets, OAuth access/refresh tokens, API keys and recovery codes are redacted before reaching the browser. MFA recovery-code availability remains visible as a boolean; the inspector never requests recovery codes or creates a user session.

Inspection reads server-saved data only. Unsynced plans, local recovery snapshots, dismissed notices and other browser-only state cannot be read from another person's device. Private feedback is sent anonymously to Discord without an account association, so it is not attributed to a user here.

## Discord webhook and rate limiting

Create a webhook in the private Discord channel that should receive feedback and store it only in `DISCORD_FEEDBACK_WEBHOOK_URL`. The route uses an embed with `allowed_mentions.parse = []`, also inserts a zero-width separator after `@`, removes page query strings, and never forwards request headers or cookies.

The default feedback limiter allows five accepted attempts per privacy-preserving identifier per ten minutes, plus a shared global ceiling. It HMACs the trusted connecting address and never logs the address or full message. Production limits use atomic counters in the private Appwrite `security_state` table; development and tests use a bounded local store. Complete the [security migration](./security.md#private-data-and-shared-limit-migration) before deployment. Visitor-supplied IP headers are ignored; Vercel supplies a platform-owned address, while another proxy must authenticate its overwritten address header with the configured server secret.

## Deployment checks

1. Create all three tables, columns, and indexes, then wait until every Appwrite column/index status is `available`.
2. Configure production environment variables in the hosting provider; do not commit `.env.local`.
3. Confirm the production and local hostnames exist as Appwrite Web platforms so verification, recovery, and browser sessions work.
4. Verify the administrator email once, set the stable user ID allowlist, and sign in through `/admin/login`.
5. Create draft records, preview them, publish them, and check the public planner and `/credit` page in Thai and English.
6. Send one non-sensitive test feedback message and confirm the private Discord channel receives it without pinging mentions.
7. Run `pnpm lint`, `pnpm test`, and `pnpm build` before release.
