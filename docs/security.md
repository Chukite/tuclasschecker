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
- Administrator authorization repeats the Appwrite account lookup, verified-email check, email allowlist, and optional stable user-ID check on every protected operation.
- The admin session is an HttpOnly, Secure, SameSite=Strict `__Host-` cookie in production.
- Admin mutations enforce same-origin browser metadata, JSON media type, declared size, and actual streamed body size.
- Public APIs return explicit DTOs rather than raw Appwrite rows. Upstream service errors are logged only by type and become generic client messages.
- User schedule rows retain owner-only row permissions. Content tables retain row security and no browser permissions.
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
- Give the Appwrite server API key only the scopes required by the course/content tables.
- Keep Cloudflare or the deployment proxy rate limits on authentication, feedback, and course-search paths. The in-process feedback limiter is defense in depth, not a distributed global quota.
- Rotate the Discord webhook and Appwrite API key immediately if either appears in logs, source control, or browser bundles.

## Release verification

Run the following before deploying:

```bash
pnpm audit --audit-level=low
pnpm lint
pnpm test
pnpm build
git diff --check
```

After deployment, verify callback redirects and headers with dummy values only. Never paste a real secret into a terminal transcript, issue, chat, screenshot, or public scanner.
