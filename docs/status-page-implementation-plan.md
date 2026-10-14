# Better Stack status-page implementation plan

Revision: **2026-10-11 — separate hosted page with zero scheduled Appwrite traffic**.

This supersedes the earlier six-monitor design and the temporary lightweight 30-minute check. The user chose to keep the original statistics page and open Better Stack with a button. The [operations runbook](status-operations.md) records the live inventory and release state.

## 1. Objective

Keep `/stats` as the existing public user-statistics view. Add one button opening the independent [Better Stack status page](https://tuclasscheck.betteruptime.com) in a new tab. Preserve `/api/stats`, the original counts/scene and private `/stastic`.

Better Stack hosts incident and maintenance communications. **No automatic monitor contacts Appwrite.** Operators publish updates manually. This provides independent communications without scheduled Appwrite usage, while giving up automatic outage detection.

## 2. Architecture

```mermaid
flowchart LR
    Stats["Existing /stats and external button"] --> Hosted["Better Stack hosted status page"]
    Operator["Operator in Better Stack dashboard"] --> Reports["Manual incident / maintenance reports"]
    Reports --> Hosted
    Student["Student with bookmarked independent URL"] --> Hosted
```

There is no status collector, status database, health probe, in-app feed, application proxy or embedded provider widget. A status-page visitor does not query the application.

An external button does not make normal app visits use zero hosting resources. Loading `/stats` retains ordinary Site requests/bandwidth and the existing user-count behavior. All scheduled status traffic and status database reads/writes are zero.

## 3. Repository and hosting boundaries

- Work in `E:\Chukite\tuclasschecker` and preserve unrelated changes.
- Keep Next.js App Router, React, TypeScript and existing component patterns.
- Development remains Vercel; production remains Appwrite. No cron or hosting migration is required.
- Keep Appwrite API keys and other secrets server-only. The integration needs only a public status URL.
- Do not infer live course/seat availability from a status page.
- Preserve the independent provider URL for outages; an app redirect is unavailable when the app is down.

## 4. Application integration

| Path | Responsibility |
| --- | --- |
| `src/app/stats/page.tsx` | Original statistics with an external System status button |
| `src/app/stats/stats.module.css` | Existing layout; accessible external-link styling |
| `src/lib/status-page-config.ts` | Fixed trusted HTTPS destination validation |
| `src/app/status/route.ts` | Optional fixed 307 convenience redirect |
| `src/components/SiteNavbar.tsx` | Direct independent status link |
| `src/components/UnderUpdatePage.tsx` | Direct status access during app maintenance |
| `.env.example` | Public status URL, no monitoring secrets |
| `docs/status-operations.md` | Manual reporting, preserved monitor inventory, quota boundary |

Use an ordinary anchor with `target="_blank"`, `rel="noreferrer"`, a visible external indicator and an accessible label identifying the new tab. Keep a 44px touch target and visible keyboard focus. No prefetch or status request should run when rendering or idling.

The URL validator accepts the known provider hostname and reserved future custom hostname, HTTPS only, without credentials/path/query/fragment. Invalid input falls back to the known provider URL. Do not accept caller-controlled redirect targets.

The earlier native status UI, feed adapter/proxy, database health routes, hidden monitor markers and private probe settings are removed. No status CSP exception, iframe or external script is needed.

## 5. Better Stack configuration

Use the existing team `613244` and published page `266892`.

| Setting | Choice |
| --- | --- |
| Production HTTP/API/source monitors | All paused |
| Public components | Manually tracked Website, Course search and Accounts |
| Widget | Current status only |
| Names / explanations | Bilingual, explicitly manual with no automated checks |
| Overall meaning | Operator-reported incidents, not measured service health |
| Page appearance | Modern look, System theme, vertical layout |
| Languages / dates | Thai and English, Bangkok timezone |
| Automatic public reports | Off |
| Subscriber notifications / paid additions | Off |

Better Stack manual items have no automated checks/alerts and derive status from manually published reports. Their default operational state means no report currently marks them down; it is not proof of successful website/database access. Use explicit scope copy and avoid publishing measured uptime/history for these items. [Manual item behavior](https://betterstack.com/docs/uptime/working-with-status-pages/manually-tracked-item/).

Announcement:

> หน้านี้แสดงรายงานเหตุขัดข้องและการปรับปรุงจากผู้ดูแล ไม่มีการตรวจสอบอัตโนมัติหรือการวัดความพร้อมใช้งาน • Manual incident and maintenance updates only. No automated checks or measured uptime.

Preserve existing monitor records/history. Remove only their public-page attachments and replace them with manual items. Preserve existing operator-created incidents/maintenance reports and review affected-service selections after structure changes.

## 6. Quotas and tradeoffs

| Status activity | Appwrite impact |
| --- | --- |
| Scheduled uptime/source checks | Zero — all monitors paused |
| Status storage/history | Zero — Better Stack owns it |
| Status page visits | Served by Better Stack |
| App status polling / proxy | None |
| External button | No background request or database call |
| Existing app/statistics visits | Existing hosting and application usage remains |

Seven paused monitor definitions remain reserved and may still occupy Better Stack monitor slots. One hosted page remains in use. No paid feature or purchase is required for this setup.

There are no automatic failure/recovery alerts. Someone must notice an incident, verify impact, publish a report, provide updates and resolve it. The page cannot promise real-time health or measured uptime.

Any later check of an Appwrite-hosted URL necessarily creates hosting traffic. Database probes add reads as well. Do not resume checks merely because the app is deployed; require a newly accepted quota budget and accurate coverage copy first.

## 7. Incident and maintenance workflow

1. Diagnose impact using existing operational evidence.
2. In Better Stack, create a public status report for the affected manual services.
3. Enter concise Thai/English text, impact, timing and next update. Keep notifications off.
4. Add progress updates manually; resolve after verified recovery.
5. Schedule planned maintenance with a finite start/end and the correct affected services.

The existing app maintenance flag and Better Stack reports remain independent. A public report does not change the app. Its expiry does not prove recovery. Coordinate both manually and preserve operator-entered schedules.

Use public resource IDs only for any future API publishing; monitor IDs and manual item IDs are different. Dashboard publishing needs no application management token.

## 8. Release and review

- [x] Preserve original statistics and private analytics functionality.
- [x] Add a direct external status button and retain independent navigation/maintenance links.
- [x] Remove the native status section, polling/proxy and database health endpoints.
- [x] Pause all Appwrite-facing monitors and preserve their history.
- [x] Configure clearly labelled manual public services with current-only widgets.
- [x] Remove unused private health configuration and document the zero scheduled traffic boundary.
- [ ] Release reviewed app changes through the normal Appwrite production workflow.

Review link target, keyboard focus, existing counts, responsive layout and absence of status API calls. Run targeted lint/type checks as appropriate; do not disrupt production or create fake public incidents. Record unrelated existing failures separately.

The live production source predates local statistics/navigation work. Do not blindly deploy the unrelated unfinished checkout. Current hosting/deployment details are in the runbook. No production deployment, DNS change, schema change or paid upgrade was performed.

## 9. Rollback and optional future work

Rollback can remove the external button/links while leaving the independent hosted page and report history available. Keep all monitors paused.

Automatic monitoring, authenticated schedule transactions, browser checks, source probes, subscriber notifications, a custom domain and maintenance automation require a separate scope and quota review. They are not prerequisites for this release.

