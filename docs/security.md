# Security model and deployment checks

TU Class Check is guest-first, but authenticated schedules, content administration, password recovery, and email verification cross security boundaries. This document records the protections that must remain in place.

## Sensitive authentication callbacks

Appwrite appends `userId` and a one-time `secret` to email-verification and password-recovery redirect URLs. The application handles those URLs as follows:

1. `src/proxy.ts` intercepts `/verify-email` and `/reset-password` before rendering.
2. It returns a `303` that moves both values into a URL fragment and drops unrelated query parameters.
3. The browser never sends that fragment in HTTP requests or referrer headers.
4. The callback page consumes the fragment once and immediately removes it from browser history.
5. Verification requires an explicit confirmation and a signed-in Appwrite user whose ID matches the callback.

Both callback routes send `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`. They are also disallowed in `robots.txt`.

The provider's original callback necessarily reaches the CDN once with query parameters before the application can redirect it. Production CDN, WAF, analytics, and access-log settings must therefore redact query strings for `/verify-email`, `/reset-password`, and `/auth/oauth/callback`. Do not submit these URLs to public URL scanners. Previously archived links cannot be removed by an application deploy; request removal from the archive when possible. Appwrite email tokens are one-time and expire, but a newly exposed recovery link must still be treated as an incident.

Google OAuth success and failure redirects land on `/auth/oauth/callback`. The proxy accepts only the application's four expected Google result markers, reads only bounded `type` and numeric `code` fields from Appwrite's untrusted error payload, maps them to a fixed category, and sends a `303` to the application with only that normalized result. The browser consumes the normalized marker once and removes it from history. OAuth callback responses are `no-store`, `no-referrer`, and `noindex`; raw Appwrite/Google messages and descriptions must never reach rendered application code or the browser console.

Signed-in users can remove their Google identity from the account menu. The UI requires an explicit confirmation and deletes only that Appwrite identity; it does not delete the Appwrite user, schedule data, or current session. If `passwordUpdate` is empty, Google is the only sign-in method supported by this application, so unlinking stays blocked until the user completes a password-recovery link and reloads the account state. Identity-not-found is treated as an idempotent success; other failures remain visible as bounded user-facing messages without provider details.

## Browser protections

Every rendered page receives a per-request nonce Content Security Policy. Scripts must come from the application and carry the nonce; inline event handlers, objects, frames, and foreign form targets are blocked. The policy permits only the Appwrite client endpoint for browser connections and the existing PromptPay image host for donation QR images.

The application also sends MIME-sniffing, clickjacking, referrer, HSTS, opener-isolation, origin-agent, DNS-prefetch, legacy cross-domain, and restrictive browser-feature headers. Do not weaken these headers to solve a third-party integration without documenting and testing the minimum required exception.

## Server and data boundaries

- `APPWRITE_API_KEY`, the Discord webhook, administrator identifiers, and rate-limit salts are server-only and must never use a `NEXT_PUBLIC_` prefix.
- Cloudflare analytics credentials, account IDs, and zone IDs are also server-only. The `/stastic` page requires the existing admin authorization, and `/api/admin/analytics` authorizes before reading its internal cache or contacting Cloudflare.
- Private analytics API results are normalized aggregates, returned with `Cache-Control: private, no-store`, and are not persisted in browser storage. The Cloudflare token should have read-only analytics access scoped to the intended zone.
- `/stats` and its unchanged `/api/stats` publish only three whole-zone unique-IP estimates for 1, 7, and 30 days. This fixed projection takes no filters and exposes no private analytics, account IDs, zone IDs, or tokens. Its status button is an ordinary external link to Better Stack, with no status polling, iframe, provider script, application proxy or database health route. The existing CSP needs no Better Stack exception.
- The public `NEXT_PUBLIC_STATUS_PAGE_URL` is validated against fixed trusted HTTPS status hostnames, with no credentials, path, query or fragment. No Better Stack management token or monitoring credential is needed. All Appwrite-facing monitors are paused; the independent page is used for manual incident and maintenance updates. See [status operations](status-operations.md).
- Administrator authorization repeats the Appwrite account lookup, verified-email check, email allowlist, and optional stable user-ID check on every protected operation.
- The admin session is an HttpOnly, Secure, SameSite=Strict `__Host-` cookie in production.
- Admin mutations enforce same-origin browser metadata, JSON media type, declared size, and actual streamed body size.
- Public APIs return explicit DTOs rather than raw Appwrite rows. Upstream service errors are logged only by type and become generic client messages.
- Private schedules use `/api/schedule`; each operation validates a verified Appwrite JWT and derives the row ID from that account. The browser's expected owner must also match before a write, preventing account-switch races. The production migration gives the schedule table no client permissions and **Row security disabled**, so legacy row grants cannot expose data or permit direct subscriptions. During the shared Vercel development rollout, the compatibility bridge below checks existing owner grants instead. Content tables retain their existing row-security settings.
- The optional MCP endpoint uses a revocable Appwrite OAuth access token for the exact MCP URL. The `tucc.schedule.read` scope grants read-only access; `tucc.schedule.write` grants read and edit access, as shown on the consent page. Editing is limited to one course in the verified token subject's private schedule. Additions resolve a catalog row by ID, and writes to an existing plan use a transaction with a live snapshot check. The OAuth consent page is served with no-store and no-referrer headers. Keep the introspection key server-only and avoid logging authorization headers or OAuth query strings. See [MCP setup](mcp-setup.md).
- Realtime schedule sync is disabled unless `NEXT_PUBLIC_REALTIME_SYNC_ENABLED=true` is set at build time. While disabled, the session API refuses join/heartbeat requests and background polls (`/api/schedule?deviceId=`) are refused before any Appwrite call, so no device leases are written; plans still sync on load and after each save. When enabled, background updates poll the private API every 12 seconds with a device lease. Production leases and fixed capacity slots live in Appwrite, and each 20-second heartbeat writes several rows, so enabling it spends Free-plan write quota quickly; transactions enforce the two-device/250-user limits across instances. Direct browser Appwrite subscriptions are removed. JWTs renew before expiration.
- API and feedback limits are process-local, in-memory windows in every environment. They never read or write Appwrite rows, because the earlier shared `security_state` counters spent Free-plan write quota on every request and failed closed once it ran out. Public course search (`/api/courses`) has no application rate limit; it serves cached public catalog reads. Only an authenticated proxy or Vercel's platform-owned header supplies a client address; arbitrary forwarded headers cannot reset a limit. Behind an unauthenticated proxy, all visitors share one address bucket, so per-address limits act as per-instance ceilings.
- Feedback strips URL query strings, neutralizes Discord mentions, rejects cross-site browser requests, limits body size, uses a honeypot/minimum-fill-time check, and rate-limits submissions.

## Required production configuration

- Use only HTTPS callback and site URLs registered as Appwrite Web platforms.
- Use a verified, same-site Appwrite API custom domain for `NEXT_PUBLIC_APPWRITE_ENDPOINT` so browser session cookies remain first-party on Safari/iOS. Keep the server-only `APPWRITE_ENDPOINT` on the regional Appwrite endpoint.
- When Cloudflare manages DNS, keep the Appwrite API CNAME in DNS-only mode so Appwrite can serve and renew its own certificate. This does not disable Cloudflare proxying or WAF protection for the main application hostname.
- Declare only the three basic Appwrite Google scopes in Google Auth Platform Data Access: `openid`, `userinfo.email`, and `userinfo.profile`. Missing declarations can make new OAuth grants fail even when the client and redirect URI are valid.
- Register both the regional Appwrite OAuth callback and the custom-domain callback in the Google OAuth client during migration. Remove the regional callback only after all deployments use the custom endpoint and rollback is no longer needed.
- Keep the Google OAuth Client Secret only in the Appwrite provider configuration. Never add it to source control or a `NEXT_PUBLIC_*` variable.
- Let Appwrite perform OAuth identity/email matching. Do not add a browser or application endpoint that merges users by an unverified client-supplied email.
- Keep static icons and `/auth/oauth/callback` free of browser challenges. Scope any WAF skip narrowly to the exact callback/static paths; never allow-list every visitor or exclude the entire application hostname.
- Set `ADMIN_USER_ID` as well as `ADMIN_EMAIL` for the administrator.
- Set a random `FEEDBACK_RATE_LIMIT_SECRET`; do not reuse the Appwrite project ID.
- Keep Appwrite password minimum length at 8 or higher (the app enforces `MIN_PASSWORD_LENGTH`) and enable password dictionary, password history, and personal-data checks in Auth security settings.
- Enable Appwrite Email OTP in Auth settings. Email/password registration and unverified email/password logins use Appwrite's six-digit email token before the application accepts a session; Appwrite tokens expire after 15 minutes.
- Give the Appwrite server API key only the scopes required by the course/content tables and the existing private schedule/sync services, plus `users.read` for read-only admin user inspection. Do not grant user-write or impersonation access for inspection.
- Use Cloudflare or deployment-proxy request limits for cross-instance abuse protection. Application limits are per server instance only and cost no database operations.
- Rotate the Discord webhook and Appwrite API key immediately if either appears in logs, source control, or browser bundles.

## Release verification

### Private-data and shared-limit migration

Appwrite production requires schema and permission changes before enabling the new server APIs. Deployed handlers fail closed if shared security storage is unavailable. Appwrite production also requires the private schedule-table boundary.

Local `pnpm dev` and the explicitly enabled Vercel development bridge can load and save against the legacy schedule table while Appwrite production still needs its existing permissions. This compatibility path requires row security, permits only the legacy table-level `create("users")` grant, and checks that every existing row grant belongs exclusively to the verified account before reading or writing. New development rows retain that owner's read/update/delete grants so the older deployment can still use them. Table permissions are never changed by a request. Broad read/update grants and foreign, public or missing row ownership are rejected.

`vercel.json` enables the server-only `APPWRITE_LEGACY_SCHEDULE_COMPATIBILITY=true` flag for development hosting. The bridge additionally requires the platform's `VERCEL=1`; setting the compatibility flag on Appwrite production cannot enable it. Vercel builds have `NODE_ENV=production`, so checking `NODE_ENV=development` alone does not cover a deployed development site. Realtime leases use Appwrite in this mode only when realtime sync is enabled; rate limits never do. The bridge preserves the legacy deployment's access model until a coordinated production migration; it does not provide the final server-only database boundary.

For the shared Vercel development rollout, run `pnpm setup:security --prepare` before deploying. This creates and verifies the private `security_state` table, its index and 250 fixed realtime slots, and widens the existing study-year column to 20. It preserves existing schedule table permissions, row security, saved contents and row timestamps. It refuses a missing schedule table or an existing security table with unsafe permissions. The default command remains read-only. Remove the Vercel compatibility flag after the full production cutover below.

1. Run `pnpm setup:security` against the intended environment. Its default mode only reads table metadata and prints the planned changes.
2. Review the result, coordinate the application rollout, then run `pnpm setup:security --apply` in that environment. It creates the private `security_state` table and 250 fixed realtime slots, then removes schedule table permissions and disables its row security. An older four-year active-plan column is widened to match the application's supported 20 years. Existing schedule contents and timestamps are preserved; existing active slots are not reset on reruns.
3. The runtime key needs table metadata reads, row reads/writes, and transaction reads/writes. Use a separate setup key for table, column and index administration; remove its schema-administration scopes from the runtime key. Preserve existing read-only scopes required by other admin features.
4. Vercel automatically supplies a trusted client address. Other proxies must overwrite `x-tucc-proxy-secret` with `TRUSTED_PROXY_SECRET` (a random secret of at least 32 characters) and overwrite the address header named by `TRUSTED_CLIENT_IP_HEADER`. Keep both secrets server-side. Without a trusted address, callers share an anonymous quota; arbitrary visitor headers are ignored.
5. Verify a normal verified user can save, load and synchronize an existing plan. An unverified session, another account's expected owner, expired device lease, and direct browser database access must all be rejected. Check the third-device and capacity limits with non-sensitive test accounts.

The migration changes only the Appwrite project selected by its server environment. It does not deploy the application or modify Vercel/Cloudflare configuration.

### Dependency patch

Framework and transitive dependencies are updated to patched versions. `braces@3.0.3` has no published fix for GHSA-vfj7-8cjw-p6xm, so `patches/braces@3.0.3.patch` limits its parsed AST depth to 64 before recursive processing. `pnpm` applies this patch reproducibly through the lockfile. Regression tests exercise both compilation and expansion of nested brace/parenthesis patterns and ordinary glob expansion. The registry audit still reports this advisory because the package version has not changed; do not suppress it or remove the patch until a fixed upstream release replaces it.

Run the following before deploying:

```bash
pnpm audit --audit-level=low
pnpm lint
pnpm test
pnpm build
git diff --check
```

After deployment, verify callback redirects and headers with dummy values only. Never paste a real secret into a terminal transcript, issue, chat, screenshot, or public scanner.
