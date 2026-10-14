# `/stastic` Cloudflare Analytics Implementation Plan

**Project:** TU Class Check

**Prepared:** 2026-10-10

**Canonical checkout:** `E:\Chukite\tuclasschecker`

**Status:** Implemented and live-validated in local development on 2026-10-10. Production secrets and release remain pending.

### Implementation status

- The private `/stastic` dashboard, protected analytics API, server-side Cloudflare queries, range selection, and all five sections are implemented.
- The production application hostname is `tuclasscheck.chukite.me`, proxied through Cloudflare. Its existing automatic Web Analytics site for `chukite.me` reports this hostname; no second beacon or CSP change was needed.
- Local development has separate read-only credentials for zone analytics and account-scoped Web Analytics, stored only in ignored `.env.local`. The account token is scoped to one account and expires 2027-01-10. No token value is stored in the repository.
- Cloudflare settings confirm the page-performance and Web Vitals datasets are enabled, with 184-day retention and a 93-day maximum query duration. The implemented 24-hour, 7-day, and 30-day ranges are within those limits.
- A live 24-hour check for `tuclasscheck.chukite.me` returned 160 edge visits, 157 browser page views, and 52 Web Analytics visits. Browser performance returned page-load p75 899 ms (74 samples), LCP p75 1,373 ms, INP p75 96 ms, and CLS p75 0.035 (141 samples). These are sampled/estimated RUM measurements where indicated; Web Analytics visits are not unique visitors.
- Cloudflare's RUM schema has no unique aggregate. The dashboard queries the legacy hourly dataset for a 24-hour estimate and the daily dataset for 7- and 30-day estimates. Each query requests one whole-window unique-IP aggregate with only a time filter and no grouping dimensions. The result includes all hostnames and request sources in the zone, so it is labelled as a whole-zone estimate rather than a count for the selected website. Cloudflare describes this as an IP-based estimate, not a count of identified people ([analytics FAQ](https://developers.cloudflare.com/analytics/faq/about-analytics/)).
- On 2026-10-10 UTC, those unfiltered queries returned 159 unique IPs for the rolling 24 hours, 1,816 for the prior seven complete UTC days, and 3,871 for the prior thirty complete UTC days. These zone-wide values are not specific to the selected application hostname.
- Worker/intermediary presence has not been independently verified. Origin timings represent Cloudflare's measured response from the next upstream and do not measure app CPU, database time, or a student's full wait.
- Production Appwrite secret configuration, production deployment, and the release checks in §14 are still outstanding.

**Access assumption:** Private administrator dashboard, using the existing Appwrite admin account.

## 1. Intended result

Build `/stastic` to show the website's visitors, traffic, performance, cache behavior, and origin activity using data available from Cloudflare.

An administrator should be able to:

- See the selected website hostname and reporting period.
- Switch between Overview, Visitors, Performance, Cache, and Origin.
- View summaries, trends, and useful breakdowns.
- Select the last 24 hours, 7 days, or 30 days where the underlying datasets support those periods.
- Refresh the dashboard and see when each source was fetched.
- Understand when a value is estimated, unavailable, stale, or has no observations.
- Use the page in Thai or English, in light or dark mode, on desktop or mobile.

Keep the requested route spelling `/stastic`. Use “Website statistics” as the English page title and “สถิติเชิงลึกของเว็บไซต์” as the Thai title.

The first release reads analytics. Cloudflare configuration changes, cache purging, WAF controls, paid plan upgrades, persistent analytics warehousing, and public statistics sharing are separate work.

## 2. Repository facts to build on

These observations describe the local checkout on the preparation date. Recheck the files before implementation because the working tree already contains unrelated changes.

| Existing file or system | How the implementation should use it |
| --- | --- |
| [Agent guide](../AGENTS.md) | Follow the canonical checkout, secret handling, and hosting instructions. |
| `package.json` | Next.js 16.2.10, React 19.2.4, TypeScript, pnpm, CSS Modules, Lucide, and Vitest are available. A chart library is not currently installed. |
| `src/lib/admin-auth.ts` | Reuse `requireAdmin()` and its verified email, email allowlist, and optional user ID checks. Authorization revalidates the Appwrite account. |
| `src/lib/admin-api.ts` | Follow the existing concealed `404` response for unauthorized protected API operations. Add analytics error handling for the new service. |
| `src/app/admin/page.tsx` | Follow the dynamic server page and admin authorization pattern. |
| `src/components/admin/AdminAutoAuth.tsx` | Reuse the sign-in flow. Its two successful redirects currently point to `/admin`; returning to `/stastic` requires a small, explicit change. |
| `src/components/admin/AdminDashboard.tsx` | Add an admin navigation link. Reuse its session renewal behavior, currently every 10 minutes. |
| `src/components/ThemeToggle.tsx` | Reuse the existing theme preference and `data-theme` behavior. |
| `next.config.ts` | Extend the private page headers to `/stastic`. `/api/admin/:path*` already has private headers. |
| `src/app/robots.ts` | Add `/stastic` to the existing crawler exclusions. |
| `src/proxy.ts` and `src/app/layout.tsx` | Preserve the per-request nonce CSP. The current browser connection policy does not include Cloudflare's beacon destination. |
| [Security guidance](security.md) | Preserve the callback, credential, browser, and admin boundaries. |
| [Admin setup](admin-content-setup.md) | Reuse the configured Appwrite administrator and session exchange. |
| `vercel.json` | Development hosting currently uses Vercel with `fluid: true` and region `sin1`. Production hosting is Appwrite according to the agent guide. |

The current `/admin` implementation displays `AdminAutoAuth` when page authorization fails. This differs from an older statement in the admin setup document that describes a page-level `404`; follow the current code and update that description if the implementation touches it.

## 3. Establish Cloudflare coverage before choosing queries

No live Cloudflare account, zone, token, DNS configuration, or plan was inspected for this document. Those details are implementation prerequisites.

### 3.1 Record the actual deployment scope

Collect and document:

1. The production application hostname and any redirect aliases such as `www`.
2. The Cloudflare zone containing that hostname and its account ID.
3. Whether the application hostname is proxied through Cloudflare.
4. The zone plan and accessible analytics fields.
5. Whether Cloudflare Web Analytics is already collecting browser data.
6. Its Web Analytics site identifier and the account that owns it.
7. Any Workers, tiered caching, or other intermediaries that affect request accounting.

Cloudflare's edge analytics describe requests that pass through its network. A DNS-only hostname does not provide the same edge traffic, cache, or origin visibility. Browser analytics can also be installed on a website that is not proxied. See [Cloudflare analytics coverage](https://developers.cloudflare.com/analytics/faq/about-analytics/) and [Web Analytics setup](https://developers.cloudflare.com/web-analytics/get-started/).

For this project, preserve the documented DNS-only configuration of the Appwrite **API** custom domain. The main application hostname can have a different proxy setting. Its Cloudflare origin metrics describe the next upstream serving the website; they do not automatically include browser-to-Appwrite requests or the server's Appwrite database calls.

Keep production, Vercel previews, and localhost distinct. Local and preview dashboards may deliberately read production analytics with a clear hostname label, but their own browsing traffic must not be presented as production traffic.

### 3.2 Discover capabilities

Use GraphQL schema introspection and the account/zone `settings` nodes to check dataset availability and field access. Record `enabled`, `availableFields`, `notOlderThan`, `maxDuration`, `maxPageSize`, and `maxNumberOfFields` where exposed. These establish the actual query limits for this account and zone. See [Cloudflare's settings node](https://developers.cloudflare.com/analytics/graphql-api/features/discovery/settings/) and [GraphQL limits](https://developers.cloudflare.com/analytics/graphql-api/limits/).

Create a capability map before constructing dashboard queries:

- Dataset and scope: account or zone.
- Supported dimensions, aggregates, filters, and units.
- Supported reporting periods and bucket sizes.
- Hostname or site filter support.
- Sampling metadata availability.
- Which dashboard metrics can be populated.

Cache discovery results on the server for about one hour. Refresh after an entitlement or schema error. Introspection belongs in server setup/discovery, rather than every dashboard refresh.

**Scope rule:** Host-specific fallback queries must preserve the selected hostname. The unique-IP card is an intentional exception: its unfiltered whole-zone scope must be explicit, and it must never be substituted for the selected website's page views, visits, or traffic.

## 4. Metric and data source map

Use the [Cloudflare GraphQL Analytics API](https://developers.cloudflare.com/analytics/graphql-api/) at `https://api.cloudflare.com/client/v4/graphql`. Fetch it from the Next.js server using native `fetch`; a Cloudflare SDK or GraphQL client package is unnecessary for the initial implementation.

The following are candidate datasets. Final selections and field names must come from discovery, rather than assuming every field is accessible.

| Dashboard area | Requested information | Candidate source | Availability behavior |
| --- | --- | --- | --- |
| Overview / Traffic | Requests, response bytes, traffic trend, HTTP status distribution | Zone `httpRequestsAdaptiveGroups` | Enable the fields and hostname filters confirmed for the zone. |
| Visitors | Browser visits, page views, top pages, referrers, countries, browser/device breakdowns | Account `rumPageloadEventsAdaptiveGroups` | Requires a collecting Web Analytics site and accessible fields. |
| Visitors | Cloudflare unique-IP estimate | Zone `httpRequests1hGroups` for 24 hours; `httpRequests1dGroups` for 7 and 30 days | Show only a single aggregate row with time filters; label the whole-zone scope and IP-based estimate. |
| Performance | Edge timing and origin timing distributions | Accessible HTTP timing aggregates | Label the exact timing and percentile returned. |
| Performance | Browser page load timing and Core Web Vitals | Account `rumPerformanceEventsAdaptiveGroups` and `rumWebVitalsEventsAdaptiveGroups` | Requires browser observations; individual metrics may be missing. |
| Cache | Cache status counts and bytes; trends and top uncached resources | HTTP aggregates exposing cache dimensions | Show only supported breakdowns and reporting periods. |
| Origin | Observed origin response statuses, origin timing, and upstream bytes if exposed | HTTP aggregates exposing origin fields | Clearly identify the next upstream and metrics actually observed. |

Cloudflare lists these HTTP and RUM dataset families in its [GraphQL dataset reference](https://developers.cloudflare.com/data-localization/metadata-boundary/graphql-datasets/). That reference identifies datasets; it does not guarantee a particular token's access or every field's availability.

Cloudflare's Cache Analytics product has separate plan and retention restrictions. Treat the product's dashboard availability and the GraphQL fields accessible to this token as separate checks. A Free zone must receive supported metrics and clear unavailable states without an assumed upgrade. See [Cache Analytics availability and definitions](https://developers.cloudflare.com/cache/performance-review/cache-analytics/).

## 5. Define the numbers before displaying them

### 5.1 Visitors and requests

- **Requests:** HTTP requests in the selected edge dataset and scope. Assets, APIs, and automated clients can contribute.
- **Browser visits and page views:** Use the definitions provided by the chosen Web Analytics dataset. Describe them in help text.
- **Unique visitors:** Show Cloudflare's unique-IP estimate only when one aggregate represents the complete requested period. The current legacy datasets do not filter by hostname, request source, or bot status, so label this value as a whole-zone estimate. Do not add hourly or daily unique counts together.
- **Fallback visits:** If only an edge visit estimate is available, label it “Edge visits” with its source. Do not substitute request counts for visitor counts.
- **Top countries/pages:** Label whether the table measures requests, browser visits, or page views. A request path ranking is different from a page view ranking.

Browser analytics can miss visitors who block or never execute its beacon. Compare it with edge data as a separate measurement source. Cloudflare explains the collection differences and SPA behavior in its [Web Analytics FAQ](https://developers.cloudflare.com/web-analytics/faq/).

### 5.2 Cache

Start with an explicit **strict cache hit rate**:

```text
strict cache hit rate = requests with cache status HIT / all scoped requests × 100
```

Normalize the API's cache status casing before classification. Preserve MISS, EXPIRED, REVALIDATED, BYPASS, DYNAMIC, STALE, UPDATING, and unknown values separately when returned. Include the denominator definition in the UI.

If a later card uses Cloudflare's broader “served by Cloudflare” classification, give it a separate name and documented mapping. Revalidation contacts the origin even when the response body comes from cache; its request and data transfer classifications therefore differ. See [Cloudflare's request versus data transfer accounting](https://developers.cloudflare.com/cache/performance-review/cache-analytics/).

Display response bytes associated with cache hits as **cache hit response bytes**. Label broader cache-served bytes only after validating their classification. These are traffic measurements; calculating hosting cost savings requires the origin provider's pricing and billing data.

### 5.3 Origin and errors

- Use a documented origin request aggregate if the accessible schema provides one.
- If only `originResponseStatus > 0` can identify activity, label the resulting count **requests with an origin response**. Connection failures can lack an origin HTTP response, so this is an incomplete measure of origin attempts.
- Do not derive origin requests as `all requests - cache hits`; edge-generated responses and intermediary behavior invalidate that assumption.
- Keep **edge 5xx rate** and **origin HTTP 5xx rate** separate.
- Calculate edge 5xx rate against all scoped edge requests. Calculate origin HTTP 5xx rate against requests with an observed origin HTTP response.
- Treat Cloudflare-generated 52x responses as edge statuses; they may indicate an origin connection problem without an origin HTTP response.
- Show upstream bytes only if a documented field exists. Edge response bytes cannot automatically be relabeled origin bandwidth.

Origin response timing describes the Cloudflare-to-upstream measurement supplied by that field. It does not establish server CPU, RAM, database latency, application uptime, or the full time a student waits for a page.

### 5.4 Timing, aggregation, and quality

- Show units explicitly: requests, bytes, milliseconds, percentages, or unitless CLS.
- Use direct full-window percentile aggregates where available. Do not average hourly p95 values to produce a daily p95.
- Combine counts and bytes by addition across nonoverlapping windows. Combine averages only with the correct contributing sample counts. If those counts are unavailable, omit the combined average.
- Do not merge unique counts or percentiles from slices as though they were additive. Disable those metrics for a range when a valid full-window query is unavailable.
- Calculate a ratio from one consistent source/window snapshot. Do not combine a stale numerator with a fresh denominator.
- Represent a missing value or a zero denominator as `null`, displayed as “—” with a reason. A confirmed zero observation count can display `0`.
- Mark adaptive results as estimates when appropriate. Cloudflare's aggregate analytics can already extrapolate sampled counts; do not multiply aggregates by `sampleInterval` again without dataset-specific documentation. See [Cloudflare sampling](https://developers.cloudflare.com/analytics/graphql-api/sampling/).
- Show the selected query window and each source's fetch time. Do not claim an ingestion watermark or zero reporting delay unless the source supplies that information.

For browser performance, prioritize LCP, INP, and CLS at p75 where supported, with sample coverage. Describe missing browser observations separately from poor performance. See [Cloudflare Core Web Vitals](https://developers.cloudflare.com/web-analytics/data-metrics/core-web-vitals/).

## 6. Dashboard layout and behavior

### 6.1 Main layout

```text
Website statistics                           Back to admin
production.example.com     Last 24 hours     Refresh
Source status: Cloudflare edge / Browser analytics
Fetched: ...               Reporting window: ...

[Overview] [Visitors] [Performance] [Cache] [Origin]

[Browser visits] [Requests] [Data transfer]
[Cache hit rate] [Origin timing] [Edge 5xx rate]

Traffic over time

Selected tab's charts, definitions, and breakdown tables
```

Use the current app's typography, CSS variables, CSS Modules, controls, and Lucide icons. Put the dashboard link inside administrator navigation. Thai/English language controls and `ThemeToggle` should be available on the page.

Charts should use labelled axes, visible units, and a text/table alternative. Prefer a small reusable SVG trend component for the first release. If interaction requires a chart package, add one package after checking its React compatibility and accessible output; isolate it to this route.

### 6.2 Tab contents

| Tab | Contents |
| --- | --- |
| Overview | Main summary cards, traffic trend, edge status totals, and notices about unavailable sources. |
| Visitors | Browser visits/page views trend, top pages, referrers, countries, and supported device/browser breakdowns. The whole-zone unique-IP estimate appears only when a single complete-window aggregate is available. |
| Performance | Available edge/origin timing charts and browser LCP/INP/CLS cards. Each chart states its measurement point and percentile. |
| Cache | Strict hit rate, status distribution, hit response bytes, cache trend, and supported top uncached resources. |
| Origin | Origin response count/statuses, origin HTTP error rate, timing, and upstream bytes where supported. |

Show the top 10 entries for ranked breakdowns. Do not use a top-10 response as the total for the whole website. Calculate an “Other” row only when the matching full total is available and the measures are additive.

### 6.3 Controls and states

- Default to the last 24 hours. Offer 7 and 30 days based on dataset limits; explain disabled periods.
- Use UTC instants in requests. Format timestamps for `Asia/Bangkok` by default and display the timezone.
- For hourly/daily series, preserve the source's bucket boundaries. If daily buckets are UTC-based, state that rather than implying Bangkok calendar days.
- Keep range, tab, and permitted hostname in the page URL for reload/navigation. Never put credentials or arbitrary queries there.
- Cancel obsolete browser requests when controls change. Keep the last successful view labelled with its original range while the replacement loads.
- Start with manual refresh. Apply the normal server cache policy when refreshing.
- If automatic refresh is added later, use at least a 60-second interval and pause it in hidden tabs.
- Use skeletons while loading, a distinct no-observations state, and section-level errors for partial failure.
- Keep healthy sections usable when RUM, origin, or cache data is unsupported.

Comparison badges are optional after the first release. They require a matching previous period, source, scope, and valid retention. A 30-day comparison can require 60 days of history; disable it when unsupported. Show no percentage change when the previous denominator is zero.

## 7. Server architecture and authorization

```mermaid
flowchart LR
    Browser[Admin browser] --> Page[Next.js /stastic page]
    Browser --> API[GET /api/admin/analytics]
    Page --> Auth[requireAdmin]
    API --> Auth
    Auth --> Appwrite[Appwrite account verification]
    Page --> Service[Analytics service after authorization]
    API --> Service
    Service --> Cache[Internal aggregate cache]
    Service --> CF[Cloudflare GraphQL API]
    CF --> Service
    Service --> DTO[Normalized analytics response]
    DTO --> Browser
```

The page and API must authorize the request before reading cached analytics or contacting Cloudflare. Client-side visibility, a hidden navigation link, and `robots.txt` are not authorization mechanisms.

### 7.1 Page/session flow

1. Render `/stastic` dynamically and call `requireAdmin()`.
2. On authorization failure, display the existing admin sign-in component with a fixed success destination of `/stastic`.
3. Add an optional typed destination to `AdminAutoAuth`, defaulting to `/admin`. Allow only the literal destinations `/admin` and `/stastic`.
4. Update both successful redirects in that component to use the selected destination.
5. Extract the existing 10-minute admin JWT renewal into a shared client hook/component, used by the content desk and statistics dashboard.
6. On API authorization failure or failed renewal, clear analytics from the client view and show the sign-in flow. Retry only after reauthorization.
7. Reuse existing logout behavior and the HttpOnly admin cookie.

Keep the dashboard available during public maintenance mode, following the administrator page's behavior.

### 7.2 Secrets and privacy

- Add `import "server-only"` to Cloudflare configuration, request, discovery, cache, and aggregation modules.
- Keep the API token, account ID, and zone ID in server configuration. The token is the credential; IDs do not need to be browser inputs.
- Return a deliberately normalized response. Do not forward raw provider bodies or GraphQL errors.
- Never log authorization headers, JWTs, full query variables, IP addresses, or callback URL query strings.
- Use request paths without query strings for rankings. Follow the existing callback guidance for `/verify-email`, `/reset-password`, and `/auth/oauth/callback`.
- Keep aggregate analytics out of browser persistent storage. Browser storage may retain harmless display preferences.
- Add `/stastic` to `privatePageHeaders` in `next.config.ts`, page metadata `robots`, and the exclusions in `src/app/robots.ts`.
- Set `Cache-Control: private, no-store` on analytics API responses, including failures. Check that existing CDN rules respect this for `/stastic` and `/api/admin/*`.

## 8. Configuration and Web Analytics collection

### 8.1 Proposed environment variables

Document placeholder values in `.env.example` during implementation. Supply actual values through ignored local env files and the intended hosting environment.

```env
# Cloudflare analytics: server configuration
CLOUDFLARE_ANALYTICS_ENABLED=false
CLOUDFLARE_ANALYTICS_API_TOKEN=
CLOUDFLARE_ZONE_ID=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_ANALYTICS_HOSTNAMES=production.example.com
CLOUDFLARE_ANALYTICS_CACHE_TTL_SECONDS=60

# Optional browser analytics source
CLOUDFLARE_WEB_ANALYTICS_SITE_TAG=

# Optional manual beacon installation
CLOUDFLARE_WEB_ANALYTICS_BEACON_TOKEN=
```

`CLOUDFLARE_ANALYTICS_ENABLED=false` disables analytics fetching and shows a setup state after admin authorization. Require the zone, credential, and at least one allowlisted hostname for edge analytics. Require the account and validated site mapping for RUM. Missing RUM configuration should leave available edge sections working.

The beacon token is a public collection identifier embedded in the browser script. It is different from the secret analytics API token. The site tag used to filter analytics queries must be validated against the account's site configuration rather than assumed to equal the beacon token.

Create a dedicated read-only token for analytics, following [Cloudflare's Analytics API token instructions](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/). The current guide uses `Account > Account Analytics > Read`; scope resources to the intended account/zone where supported, and verify the minimum permissions against the selected datasets. DNS editing, cache purge, WAF write access, and the Global API key are unnecessary.

### 8.2 Browser beacon and the existing CSP

If browser analytics is already installed, inspect its behavior before adding a script. Use one collection mechanism: Cloudflare automatic injection or an application-installed beacon. Duplicate beacons can distort the measurements.

For this repository, prefer manual installation when automatic injection cannot carry the application's per-request nonce:

1. Use the existing root layout nonce when loading the official beacon script.
2. Add only the actual beacon collection destination to `connect-src` in `src/proxy.ts`. A server-side call to `api.cloudflare.com` needs no browser CSP exception.
3. Preserve `script-src` nonce enforcement and `strict-dynamic`.
4. Validate Cloudflare's current SPA route handling with Next.js soft navigation, hard navigation, and back/forward actions. Avoid adding duplicate page view tracking.
5. Apply Web Analytics rules or application inclusion rules to exclude administrator and sensitive callback pages. Check soft navigation transitions as well as initial loads.
6. Ensure development/previews do not send production browser analytics unless deliberately configured.
7. Document the chosen collector and update the privacy/security documentation if browser collection is newly introduced.

Cloudflare supports automatic injection and manual installation as separate setup choices. See [Web Analytics enablement](https://developers.cloudflare.com/web-analytics/get-started/) and [SPA measurement guidance](https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/). Verify the exact script and collection destinations from the current setup snippet.

## 9. Protected API contract

### 9.1 Request

```http
GET /api/admin/analytics?range=24h&hostname=production.example.com&section=overview
```

Accept only:

- `range`: `24h`, `7d`, or `30d`; default `24h`.
- `hostname`: one normalized hostname from the server allowlist; default the first configured hostname.
- `section`: `overview`, `visitors`, `performance`, `cache`, or `origin`; default `overview`.

Reject invalid, excessively long, or duplicate parameters with `400`. Authorize first so anonymous requests cannot inspect configuration. The endpoint must not accept API tokens, account/zone IDs, upstream URLs, arbitrary GraphQL, arbitrary paths, or unbounded date ranges.

### 9.2 Normalized response

Define a typed response in `src/lib/cloudflare-analytics-types.ts`. Suggested shape:

```text
schemaVersion
hostname
range
window: { start, end, bucketSize, displayTimezone }
generatedAt
availableRanges
capabilities: supported sections/metrics and stable reason codes
sections:
  overview / visitors / performance / cache / origin:
    status: ok | empty | unsupported | not_configured | stale | error
    sources: dataset name, fetch time, requested window, sampling metadata
    metrics: named values with units, availability, and source attribution
    series: ordered timestamped observations
    breakdowns: labelled top entries and coverage/truncation metadata
    notices: stable codes translated by the client
```

Use `number | null` for values and explicit statuses for reasons. Each section can combine sources, so attach fetch/quality metadata to the relevant source or metric. A fresh edge fetch must not make stale RUM values appear fresh.

Only mark a complete, successfully queried empty interval as `empty`. A null account, missing zone, permission failure, truncated result, and an upstream error need their own states.

### 9.3 HTTP behavior

| Situation | Response |
| --- | --- |
| Valid response, including partial unsupported or stale sections | `200`, with section states and notices |
| Disabled integration or missing configuration | `200`, with `not_configured` and no fabricated values |
| Invalid accepted parameter | `400`, bounded validation message |
| Unauthorized administrator | `404`, following existing protected API behavior |
| Upstream rate limit with no usable cached result | `503`, stable rate-limit code and bounded retry information |
| Upstream outage, invalid upstream response, or upstream credential failure with no usable data | `502`, sanitized service error |
| Entire upstream operation times out with no usable data | `504`, sanitized timeout error |

Handle GraphQL `errors` even when the HTTP response is `200`. Separate independent source groups so an unsupported optional field cannot invalidate all core metrics at schema validation time. Return a partial dashboard only when the surviving groups have trustworthy results.

## 10. Queries, caching, and request budgets

### 10.1 Query construction

- Keep query templates on the server and pass variables for filters.
- Use the selected zone/account from server configuration.
- Apply the exact selected hostname to standard edge queries and the validated site/hostname scope to RUM queries. The unique-IP estimate uses time filters only and is explicitly labelled whole-zone.
- Where supported, use `requestSource: "eyeball"` for client-facing edge metrics and document that scope. Cloudflare demonstrates this with hostname filters in its [HTTP events tutorial](https://developers.cloudflare.com/analytics/graphql-api/tutorials/end-customer-analytics/).
- Use half-open intervals: `datetime >= start` and `datetime < end`.
- Query full totals separately from top lists. Use enough rows for every expected series bucket.
- Sort time series explicitly; handle truncated results as incomplete rather than silently summing them.
- Fetch only the active tab's detailed breakdowns plus shared summary metrics. Load expensive details when their tab opens.
- Start with hourly buckets for 24 hours and 7 days, and daily buckets for 30 days, subject to discovered limits.

If `maxDuration` requires slicing, use nonoverlapping windows and merge only additive aggregates. If complete results cannot be obtained within the request budget, mark the range/metric unsupported or use a documented coarser aggregate with identical scope. Do not quietly shorten a “30 days” result.

### 10.2 Internal cache

Start with a bounded process-local cache of normalized aggregates:

- Default freshness TTL: 60 seconds; clamp the configured value to a sensible range such as 30–300 seconds.
- Cache key: account, zone, hostname, source group, query version, exact window, and bucket size.
- Canonicalize rolling window ends, for example to a five-minute boundary, so repeated requests reuse keys. Show the resulting actual window in the dashboard.
- Maximum entries: 100, evicting expired/least recently used entries.
- Share an in-flight promise for identical queries within an instance.
- Allow a last successful result for at most 10 minutes after an upstream failure, visibly marked stale with its original window and fetch time.
- Keep a latest-success pointer per account/zone/hostname/source group/logical range so a rolling window change does not hide an otherwise usable stale snapshot. Preserve its original window in the response.
- Never overwrite a successful cached entry with a failure or reset its age when serving stale data.
- Cache only normalized analytics and discovery results. Always run admin verification before cache access.

This cache reduces calls within an instance. It does not share results or enforce a global quota across Vercel/Appwrite instances. The first release can use it for a small administrator audience; add a shared TTL cache later if measured traffic requires one. No Appwrite analytics table is required initially.

Private HTML/API responses remain `no-store` even when their server uses this internal cache. Do not reuse `publicContentCacheHeaders()` from the public content service.

### 10.3 Upstream reliability

- Initial budget: at most ten Cloudflare HTTP calls per dashboard request, three concurrent, with an eight-second timeout per call and a 20-second overall deadline. Confirm these fit the production runtime before finalizing them.
- Count retries and range slices against that budget. Disable unsupported ranges before creating unbounded fan-out.
- Retry a transient network/5xx failure at most once when time remains. Respect rate-limit retry information instead of immediately retrying `429` responses.
- Do not retry authentication, permission, or invalid-query failures in a loop.
- Limit accepted upstream response size and validate parsed fields before normalizing.
- Record bounded operational information: source group, duration, cache outcome, and a sanitized error category. Keep tokens and provider payloads out of logs.

## 11. Proposed implementation files

Create only the modules needed as the implementation develops; these names describe responsibilities rather than requiring many small files.

| Path | Responsibility |
| --- | --- |
| `src/app/stastic/page.tsx` | Dynamic authorized entry, metadata, and initial dashboard state. |
| `src/app/stastic/loading.tsx` | Page loading skeleton. |
| `src/app/api/admin/analytics/route.ts` | Protected GET, parameter validation, response headers, and service errors. |
| `src/components/admin/StatisticsDashboard.tsx` | Tabs, range selection, source notices, language, theme, refresh, and auth-expiry handling. |
| `src/components/admin/StatisticsDashboard.module.css` | Responsive dashboard styling using current tokens. |
| `src/components/admin/StatisticsChart.tsx` | Reusable trend rendering and an accessible data alternative. |
| `src/components/admin/useAdminSession.ts` | Shared JWT renewal and expiry behavior extracted from the existing admin dashboard. |
| `src/lib/cloudflare-analytics-types.ts` | Safe shared DTOs, units, metric identifiers, and status codes; no credentials. |
| `src/lib/cloudflare-analytics-config.ts` | Server-only env parsing and hostname allowlist. |
| `src/lib/cloudflare-analytics-client.ts` | Server-only requests, deadlines, response validation, and provider error classification. |
| `src/lib/cloudflare-analytics-queries.ts` | Server-only discovery and validated query templates. |
| `src/lib/cloudflare-analytics.ts` | Server-only orchestration, aggregation, internal cache, and DTO construction. |
| `src/components/admin/AdminAutoAuth.tsx` | Optional fixed success destination, defaulting to the existing `/admin` behavior. |
| `src/components/admin/AdminDashboard.tsx` | Link to `/stastic` and reuse the shared session behavior. |
| `next.config.ts` and `src/app/robots.ts` | Private-page protections and crawler exclusions for `/stastic`. |
| `src/app/layout.tsx` and `src/proxy.ts` | Conditional beacon and minimum CSP additions if manual browser collection is needed. |
| `.env.example` and `docs/cloudflare-analytics-setup.md` | Placeholder configuration and setup/troubleshooting instructions. |
| `docs/security.md`, `docs/admin-content-setup.md`, and relevant privacy content | Document the integration and correct any descriptions changed by the implementation. |

Colocate meaningful service, API, and component tests with the related source files using the repository's existing conventions.

## 12. Implementation phases

### Phase 0 — Confirm measurable data

- [x] Record the application hostname, account/zone configuration, proxy status, and existing Web Analytics configuration.
- [x] Verify restricted zone-read and account-analytics-read tokens with live queries.
- [x] Discover available datasets, fields, hostname filters, retention, and maximum query periods.
- [x] Resolve the site tag/beacon identifier mapping for RUM.
- [x] Produce a metric capability table for the actual account; see [setup and metric boundaries](cloudflare-analytics-setup.md).
- [x] Record supported ranges and origin/Worker accounting limitations; Worker presence remains unverified.

**Exit condition:** Every planned card has a confirmed source or an explicit unavailable reason. No dependency on an unapproved paid upgrade is introduced.

### Phase 1 — Implement the server data layer

- [x] Add server-only configuration, client, query templates, and safe shared types.
- [x] Implement core edge totals/trends first.
- [x] Add cache, origin, and RUM groups according to the capability table.
- [x] Implement nulls, errors, sampling labels, units, and scope handling.
- [x] Add bounded internal caching, deadlines, and upstream call budgets.
- [x] Add `/api/admin/analytics` with authorization before all analytics access.

**Exit condition:** An authorized request returns normalized scoped data; unsupported fields or sources produce honest section states.

### Phase 2 — Connect the private dashboard

- [x] Add the dynamic `/stastic` page and admin navigation link.
- [x] Make the existing sign-in component return to the requested allowed destination.
- [x] Share session renewal with the existing admin dashboard.
- [x] Add Overview, Visitors, Performance, Cache, and Origin views.
- [x] Add range selection, manual refresh, source/fetch labels, and section errors.
- [x] Add Thai/English text, light/dark support, mobile layout, and accessible chart alternatives.
- [x] Apply private headers, metadata, and crawler exclusions.

**Exit condition:** The administrator can inspect all supported metric groups and recover from expired sessions and upstream failures.

### Phase 3 — Complete browser collection if required

- [x] Inspect the existing automatic Cloudflare Web Analytics collection and reuse it.
- [x] No manual collection was needed; the existing site already collects the production hostname.
- [x] No CSP change was needed because the existing collection mechanism remains in place.
- [ ] Verify sensitive/admin route and preview-host collection policy before production release.
- [ ] Check hard loads, soft navigation, back/forward, and duplicate collection.
- [ ] Measure and document reporting delay; current live observations are available, but no reporting SLA has been verified.

**Exit condition:** Visits and browser performance populate from real observations, or their disabled/unavailable state is documented and visible.

### Phase 4 — Validate and document deployment

- [ ] Complete the checks and acceptance criteria below.
- [ ] Compare sample reporting windows with Cloudflare's own dashboard using identical filters and definitions.
- [x] Document configuration separately for Vercel development and Appwrite production.
- [x] Document errors, missing capabilities, token rotation, and disabling the feature.
- [x] Prepare the reviewable local implementation. Production deployment remains pending; the local read-only account token was created after explicit user authorization.

## 13. Validation plan for implementation

The local implementation has received focused validation. The remaining items are required before production release.

### 13.1 Targeted automated coverage

| Area | Meaningful cases |
| --- | --- |
| Authorization | Anonymous and non-admin requests cannot read analytics or trigger Cloudflare calls, including with a warm internal cache. Verified admin access succeeds. |
| Inputs | Invalid/duplicate ranges and non-allowlisted hostnames are rejected; the browser cannot choose account, zone, token, or GraphQL. |
| Metric correctness | Cache ratio denominator, origin-versus-edge errors, null/zero handling, sample extrapolation, byte/time units, and unknown statuses. |
| Aggregation | Nonoverlapping slices, no summed unique counts, no averaged percentiles, truncation detection, and unavailable previous periods. |
| Reliability | HTTP `200` with GraphQL errors, invalid JSON, absent account/zone, missing fields, `429`, timeouts, retries, partial success, and stale expiry. |
| Cache boundaries | Authorization precedes cache access; hostname/zone/window keys stay isolated; identical requests coalesce; stale results keep their original time. |
| Dashboard | Range switching cancels obsolete requests, unavailable values differ from zero, error notices translate, and session failure clears analytics. |
| Auth integration | Default admin sign-in still returns to `/admin`; statistics sign-in returns to `/stastic`; destinations cannot become open redirects. |
| CSP / collection, if added | Nonce and existing protections remain present, only required beacon connections are allowed, and the collector is not duplicated. |

### 13.2 Manual checks

The signed-in local dashboard was opened, refreshed, and switched between sections and ranges. Live Visitor data was confirmed for the 24-hour, 7-day, and 30-day windows, including the visible whole-zone scope and exact source periods. Guest/non-admin denial, expired sessions, disabled and partial-source states, a Cloudflare-dashboard comparison, mobile/keyboard/accessibility review, both themes, and production response headers still need release validation. No beacon was added, so collector duplication and CSP changes were not introduced.

### 13.3 Repository checks at implementation completion

Run relevant focused tests during implementation, then the repository's release checks before a deployment:

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

The current [security release guidance](security.md) also calls for `pnpm audit --audit-level=low` before deployment. Record checks actually run and distinguish existing unrelated failures from failures introduced by this feature.

**Checks run for this implementation:** focused ESLint passed on the changed analytics/dashboard modules; focused Vitest passed (2 files, 8 tests). The live dashboard and all three unique-IP date windows were confirmed in the signed-in local browser. `tsc --noEmit` still reports two unrelated existing errors: a generated `.next/dev/types` route export and a `PasswordAuthResult` assignment in `src/components/AuthMenu.tsx`. Full `pnpm lint`, `pnpm test`, `pnpm build`, and the security audit have not been run.

## 14. Hosting, rollout, and rollback

1. Configure ignored local variables and run `pnpm dev` from the canonical checkout when implementation begins.
2. Validate in the intended Vercel development/preview environment with the measured hostname clearly displayed.
3. Configure Appwrite production secrets separately. Confirm outbound HTTPS and the deployed Next.js server runtime support the request budget.
4. Review the complete implementation and configuration instructions before an authorized production release.
5. Validate admin access, private response headers, a real reporting window, and browser collection after release.

The feature does not require moving hosting to Cloudflare or creating an analytics database. Avoid deployment-file changes unless runtime verification establishes a concrete need.

For rollback, disable analytics with `CLOUDFLARE_ANALYTICS_ENABLED=false` and redeploy through the normal host configuration flow. This stops analytics API fetching. Browser collection is configured separately: disable/remove its manual beacon setting or turn off automatic injection if collection must also stop. Revoke a compromised API token independently.

## 15. Acceptance criteria

- [x] `/stastic` exists and requires the existing verified administrator authorization.
- [x] The API independently enforces authorization on every request, including cache hits.
- [x] Each displayed number identifies its source, reporting window, and measurement unit.
- [x] The dashboard contains Overview, Visitors, Performance, Cache, and Origin sections with supported metrics or clear unavailable reasons.
- [x] Requests, browser visits, origin responses, page views, and the whole-zone unique-IP estimate are labelled according to their definitions; the zone-wide estimate is not presented as hostname-scoped.
- [x] Cache, origin, error, percentile, and sampling calculations follow the rules in this plan.
- [x] Time filters respect discovered field access, retention, query duration, and request budgets.
- [x] Optional metric failures leave healthy sections usable.
- [x] Empty, unsupported, not configured, stale, and failed states are represented separately.
- [x] Secrets remain on the server; private responses are not publicly cached or indexed by the application configuration.
- [x] Admin login return paths and session renewal integrate with the existing admin flow.
- [x] Thai/English, light/dark, responsive layout, and accessible chart alternatives are implemented; visual/accessibility checks remain part of release validation.
- [x] Setup instructions cover Vercel development and Appwrite production without assuming the same secret configuration.
- [ ] Actual implementation checks and any unavailable account capabilities are recorded before release.

## 16. Remaining pre-release items

- Configure both read-only Cloudflare tokens in the production Appwrite server environment, then validate egress, authorization, no-store headers, and live query behavior there.
- Compare a short reporting window with Cloudflare's own dashboard using the same hostname, UTC range, request source, and metric definitions.
- Verify guest/non-admin access denial, expired sessions, disabled configuration, and partial-failure behavior.
- Review responsive layout, keyboard access, chart alternatives, and both themes; verify the chosen collection policy for admin and preview routes.
- Resolve the unrelated TypeScript baseline errors, then run the full release commands and security audit before deployment.
- Worker/intermediary presence and exact reporting delay remain unverified; preserve these as limitations until confirmed.
- A hostname-specific unique audience count still requires a first-party unique-browser counter with persistent storage and a documented retention policy. The displayed Cloudflare estimate is zone-wide and cannot be used as the selected site's unique audience.
