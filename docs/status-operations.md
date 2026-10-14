# Status operations

Last configuration review: **2026-10-11**. Owner: **Chukite / the existing Better Stack primary responder**.

## Current configuration — separate status site, no automatic Appwrite traffic

- Statistics remain at `/stats` with the original user counts and scene. A **System status** button opens [Better Stack](https://tuclasscheck.betteruptime.com) in a new tab.
- Status content is hosted entirely on Better Stack. The app has no status poller, proxy, embedded page, health endpoint, status-history database or collector.
- All six TUCC monitors and the existing Google sample are **paused**. No monitor sends scheduled requests to the Appwrite-hosted site, course API or Account API.
- The public page uses **manually tracked items**, labelled manual updates, with **Current status only** widgets. Their states come from operator reports, not health checks or uptime measurements. [Better Stack manual items](https://betterstack.com/docs/uptime/working-with-status-pages/manually-tracked-item/).
- Public incident/maintenance updates are manual. There is **no automatic outage detection or alerting**.
- Better Stack settings are live. The application link changes are local and need the normal reviewed release to Appwrite production. No production deployment, DNS/schema change, paid upgrade or subscriber enrollment occurred.

The independent page remains accessible if the application or Appwrite fails. Bookmark the provider URL; app links require the application to be reachable.

## Quota boundary

| Activity added by status reporting | Scheduled Appwrite usage |
| --- | --- |
| Better Stack checks against production | 0 requests — all paused |
| Database health probes | 0 reads/writes — routes removed |
| Application status-feed polling/proxy | 0 requests — removed |
| Opening the Better Stack page | Served by Better Stack |
| Incident/maintenance publishing | Stored and served by Better Stack |

**This does not make the existing application free of hosting usage.** Opening `/stats` still uses ordinary Appwrite Site requests/bandwidth, and its existing user-count refreshes retain their behavior. Course searches, sign-in and schedule sync also retain their existing quotas. The added external link makes no background status request, API call or database read.

One hosted status page remains configured. Seven paused monitor definitions remain in the account and can still occupy monitor slots. No additional paid feature is enabled. Status reporting uses zero scheduled Appwrite traffic; it does not erase previous usage already incurred before pausing.

## Provider inventory

Better Stack team `613244`; page `266892`. [Configuration](https://incidents.betterstack.com/team/t613244/status-pages/266892/structure). Public [Thai](https://tuclasscheck.betteruptime.com/th) and [English](https://tuclasscheck.betteruptime.com/en) remain available.

### Public, manually tracked resources

| Service | Manual item ID | Section ID |
| --- | --- | --- |
| Website | `65443` | `357046` |
| Course search | `65444` | `357050` |
| Accounts | `65445` | `357051` |

These are manual-item identities, not monitor or public status-page-resource IDs. When publishing, select affected services by their names in the dashboard. Any future API publishing must obtain the public resource IDs first; do not substitute manual-item IDs.

Each public name says “manual updates” and its explanation says operator-reported status with no automated checks. The bilingual announcement says: “Manual incident and maintenance updates only. No automated checks or measured uptime.” Current-only widgets avoid presenting manually maintained history as measured uptime. The Thai operational heading says no ongoing incident has been reported.

### Preserved monitors — all paused and excluded from public resources

| Former contract | Monitor ID | Former public resource |
| --- | --- | --- |
| Website delivery, initially planner shell | `5053538` | `9027124` |
| Shared-plan page | `5053547` | `9027125` |
| Public course search | `5053574` | `9027126` |
| Account API reachability | `5053595` | `9027127` |
| Catalog source | `5053640` | Never published |
| Announcement source | `5053644` | Never published |
| Existing Google sample | `5053481` | Excluded |

Their records/history were not deleted. The website monitor was briefly changed from planner HTML to `/robots.txt` at 30-minute intervals on 2026-10-11, then paused when the user requested no Appwrite usage. **Do not unpause any of them under the current budget.** A release is not authorization to activate checks.

Two undeployed-source HTTP 404 setup incidents (`1030393979`, `1030394060`; group `9269418`) remain internal history. They were never published measured outages. Administrative closure must describe setup/disabled monitoring rather than claim observed database recovery.

## Hosted page settings

- Modern look, System theme, vertical layout, Bangkok timezone.
- Existing Thai translation `124952` and original English `124950` remain published.
- “Show Not monitored as green,” automatic public reports and subscriber delivery remain off.
- All public resources use Current status only; section uptime is off. The global 90-day preference is retained but no measured-history widget is published.
- Existing operator-created maintenance reports, including the October 26 notice, are preserved.
- No phone/SMS, Slack, push, synthetic account or other recipient/integration was added.

## Application configuration

```dotenv
NEXT_PUBLIC_STATUS_PAGE_URL=https://tuclasscheck.betteruptime.com
```

The value is a public destination, not a credential. The URL validator accepts only the provider hostname and the reserved future `status.tuclasscheck.chukite.me`, HTTPS without credentials/path/query/fragment. Invalid values fall back to the known provider URL. The custom domain is not configured.

Ordinary external anchors use `target="_blank"` and `rel="noreferrer"`. No provider script, iframe, CORS request or CSP exception is needed. `/status` retains a fixed 307 redirect without Appwrite/Auth access, but normal links point directly to Better Stack.

The earlier local status feed, native status section, health routes, markers and private monitoring-token/sentinel settings were removed. No health credential or Better Stack management token is required. Appwrite server secrets remain private.

Production inspection found site `6a56635e001f0603507f`, deployment `6ac3ce0482c1da6016d8`, commit `b6652b40f1e0c615da434fcdfd8edeb3e7f39b56` (2026-10-05). This predates local `/stats` and shared navigation work. Release reviewed changes with their dependencies; do not deploy the unrelated unfinished working tree. Appwrite remains production and Vercel development. Production hosting settings were not modified.

## Publish incidents and maintenance

1. Open the Better Stack page configuration and choose **Status updates → Create status report**.
2. Select the affected manual services, set Downtime or Degraded, and write a concise Thai/English title and update.
3. State verified impact, timing and next action. Exclude student data, secrets and unverified causes. Keep subscriber notification off.
4. Add progress updates manually. Resolve the report only after independently verifying recovery. There is no monitor to do this automatically.
5. Use the Maintenance tab for a finite future window. Review affected manual service selections after any structure change.

The Appwrite maintenance flag remains independent. A Better Stack report does not change the app, pause/resume checks or prove recovery. Coordinate the application switch separately. Existing operator reports were preserved; do not alter their times, contents or subscriber settings as part of this integration.

## Future changes and rollback

Keep all monitors paused unless the user accepts a new quota budget. Any real HTTP check against the Appwrite-hosted website consumes hosting traffic, even when no database is read. Three-minute catalog/content probes from four locations could add about 172,800 database reads per 30 days before retries; they are intentionally absent.

Removing the external link is sufficient to roll back app integration. Preserve the independent page, operator reports and historical monitor records. Use the provider URL during application outages or custom-domain failure. Public display and manual dashboard publishing need no management API token.

## Review results

- Targeted ESLint passed for the changed page, URL helper, redirect, links and related server rendering files.
- TypeScript `--noEmit --incremental false` reports only the existing `src/components/AcknowledgementModal.tsx:60` nullability error, outside this task.
- Browser review confirmed original `/stats` counts and external destination, the public manual-only notice/current-only service rows, and all seven monitors paused.
- Changed tracked-file whitespace review passed. Ignored local environment files remain excluded. No tests, production deployment or Appwrite writes were performed.

