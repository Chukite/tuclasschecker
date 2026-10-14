# Cloudflare website statistics

The private dashboard is available at `/stastic` to administrators authorized by the existing Appwrite admin session. Its API route is `/api/admin/analytics`. Cloudflare requests run on the server; the browser receives only normalized aggregate metrics.

The user-count section at the top of `/stats` displays the 1-, 7-, and 30-day unique-IP estimates. A separate Better Stack status section is below it; see [status operations](status-operations.md).
Its fixed `/api/stats` endpoint returns just `24h`, `7d`, and `30d` counts; it
accepts no filters and never returns private dashboard details or credentials.
It queries only the existing whole-zone unique aggregates, shares their server
cache, coalesces concurrent requests, and caches unavailable responses too.
Responses allow 60 seconds of shared caching and 300 seconds of stale revalidation.
The page refreshes once a minute while visible and shows a dash for unavailable data.
These remain whole-`chukite.me`-zone IP estimates, rather than identified users of
TU Class Check. The heading tooltip and accessible description state that scope.

## Observed production coverage

The `tuclasscheck.chukite.me` hostname is the proxied production application. Cloudflare Web Analytics already has an automatic RUM site for `chukite.me`, configured to exclude EU visitor data. Its report includes application pages on `tuclasscheck.chukite.me`, confirming that this hostname is being collected by the existing site. The local dashboard is configured for that exact hostname.

Zone HTTP analytics uses the existing read-only zone token. Browser RUM uses a separate read-only token with **Account Analytics: Read**, scoped to one Cloudflare account. That local-only token expires on 2027-01-10; both token values stay in ignored `.env.local`. The live 24-hour local dashboard returned 160 edge visits, 157 browser page views, and 52 Web Analytics visits for the selected hostname. Production Appwrite secret configuration remains pending. Account Analytics: Read can expose account analytics datasets beyond this one website, so RUM queries stay pinned to the verified site tag and hostname.

## Create and scope a token

Use a dedicated read-only token for GraphQL Analytics. Zone HTTP metrics require **Zone > Analytics > Read** scoped to the `chukite.me` zone. Browser RUM also requires **Account > Account Analytics > Read** scoped to the owning Cloudflare account. That account-level permission can read account analytics datasets beyond this one website; the dashboard still filters RUM queries by the verified site tag and exact hostname. Set a suitable expiry and keep the token private. DNS, WAF, cache-purge, and write permissions are not needed. See [Cloudflare's Analytics API token instructions](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/) and [token scope guidance](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/).

For rotation, create a replacement token with the same minimal scopes, update the server environment, restart or redeploy the application, verify the analytics query, and then revoke the old token. The local account token expires on 2027-01-10.


Find the zone ID in the Cloudflare zone overview and account ID in the account dashboard/API tokens area. Add the values only to a local ignored `.env.local` or the production server's secret environment. Never add them to a `NEXT_PUBLIC_*` variable or commit a real `.env` file.

```env
CLOUDFLARE_ANALYTICS_ENABLED=true
CLOUDFLARE_ANALYTICS_API_TOKEN=<zone-analytics-read-token>
CLOUDFLARE_WEB_ANALYTICS_API_TOKEN=<account-analytics-read-token>
CLOUDFLARE_ZONE_ID=<chukite.me-zone-id>
CLOUDFLARE_ACCOUNT_ID=<account-id>
CLOUDFLARE_ANALYTICS_HOSTNAMES=tuclasscheck.chukite.me
CLOUDFLARE_ANALYTICS_CACHE_TTL_SECONDS=60
```

`CLOUDFLARE_ACCOUNT_ID` is used for account-scope dataset discovery. Zone HTTP metrics use `CLOUDFLARE_ANALYTICS_API_TOKEN`; browser RUM can use a separate `CLOUDFLARE_WEB_ANALYTICS_API_TOKEN` with **Account Analytics: Read**. If the RUM token is omitted, the app falls back to the zone token. Zone HTTP metrics are queried by the configured zone ID and fixed hostname allowlist. The account and zone IDs are server configuration, never user inputs.

The first dashboard request discovers the token's accessible schema and dataset limits. Supported ranges and cards depend on the returned settings. The app does not assume that Free-plan access, retention, timing fields, cache fields, or query limits match another Cloudflare account. Unsupported fields and ranges stay visibly unavailable. Cloudflare's GraphQL [settings node](https://developers.cloudflare.com/analytics/graphql-api/features/discovery/settings/) reports fields, retention, maximum duration, and page limits.

## Web Analytics and browser metrics

The existing Cloudflare Web Analytics site collects pages on `tuclasscheck.chukite.me`. Set its site tag and the exact hostname in the server environment:

```env
CLOUDFLARE_WEB_ANALYTICS_SITE_TAG=<verified-site-tag>
CLOUDFLARE_WEB_ANALYTICS_HOSTNAME=tuclasscheck.chukite.me
```

The dashboard queries `rumPageloadEventsAdaptiveGroups` with the account ID, site tag, hostname, and selected time range. It reports page views, Cloudflare visits, top pages, countries, referrers, browsers, and device types. The query excludes known bots and reports Cloudflare visits separately from edge visits. A Web Analytics visit is an entry from an external site or direct link and can contain multiple page views; it is not a unique visitor count.

This account's RUM GraphQL schema has no unique-visitor aggregate. The dashboard therefore uses the legacy zone `httpRequests1hGroups` unique-IP aggregate for the last 24 hours and `httpRequests1dGroups` for 7- and 30-day windows. Each query asks Cloudflare for one whole-window aggregate with only a time filter and no grouping dimensions. The hourly dataset is limited to three days, while the daily dataset supports the longer windows. The 7- and 30-day estimates use complete UTC calendar days; the source list shows each metric's exact period. These unique-IP estimates cover every hostname and request source in the `chukite.me` zone, so they are explicitly labelled whole-zone and are not counts for `tuclasscheck.chukite.me`. Cloudflare describes unique visitors as an IP-based estimate, not a count of identified people ([analytics FAQ](https://developers.cloudflare.com/analytics/faq/about-analytics/), [GraphQL aggregate fields](https://developers.cloudflare.com/analytics/graphql-api/features/data-sets/)).

An app-specific first-party metric would count unique browser IDs, not people. It would require a persistent browser identifier and server-side storage, with an explicit retention policy and an update to the site's privacy disclosure. That collection has not been added.

The Performance tab separately queries `rumPerformanceEventsAdaptiveGroups` and `rumWebVitalsEventsAdaptiveGroups` when discovery confirms their fields and ranges. It shows full-window p75 browser page-load time, LCP, INP, and CLS, plus the page-view sample counts for each RUM dataset. Cloudflare's GraphQL LCP and INP values are in microseconds and are converted to milliseconds; CLS remains unitless. Negative Core Web Vitals values mean that the metric is unavailable and are withheld. The returned sample interval is preserved so adaptive sampling is labelled accurately.

The existing site uses Cloudflare's automatic setup. This release does not add a second beacon or change the CSP. Cloudflare documents its [Web Analytics setup](https://developers.cloudflare.com/web-analytics/get-started/) and [SPA behavior](https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/).

## Metric boundaries

- Requests, edge visits, cache classifications, and edge status codes describe the selected proxied hostname and Cloudflare's `eyeball` request source. The hostname-scoped query follows Cloudflare's [HTTP analytics example](https://developers.cloudflare.com/analytics/graphql-api/tutorials/end-customer-analytics/).
- Edge visits are not browser page views. Top paths count requests, not page views.
- Strict cache hit rate is `HIT requests / all scoped edge requests`. Cache hit response bytes include only the `HIT` classification.
- Origin request counts include only requests with an observed, nonzero origin HTTP response status. Connection failures without an origin HTTP status are not counted; this metric is incomplete by definition.
- Origin response timing describes Cloudflare-to-upstream response timing. It does not measure application CPU, database time, or a student's total wait.
- Query buckets use UTC. Displayed timestamps use `Asia/Bangkok`; each source lists its own requested data window and fetch time.
- Adaptive analytics can be sampled. The dashboard labels estimated metrics and does not multiply Cloudflare aggregates by the sample interval.

The analytics response is not persisted in browser storage. Server-side results use a bounded in-memory cache and are not durable across server restarts or instances. Private dashboard and API responses carry no-store headers.

## Troubleshooting

If the dashboard shows **Not configured**, confirm the environment is set on the Next.js server process, the feature is enabled, and the token and zone ID are present. Restart the local process after changing environment variables.

If analytics fields are unavailable, check the token's account and zone scope in Cloudflare, the selected hostname's proxy status, and the dataset settings returned to that token. If 7- or 30-day ranges are disabled, use an available period; the app does not issue wider queries than Cloudflare reports as supported.

If edge analytics load but browser visits, page views, or browser performance metrics do not, check the account-scoped **Account Analytics: Read** permission, the site-tag plus hostname filters, and the corresponding RUM dataset settings. Web Analytics collection and the RUM dataset query permissions are separate capability checks.
