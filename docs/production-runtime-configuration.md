# Veltora Global — Production runtime configuration

This document describes the live Vercel Production setup for `https://veltora-global.vercel.app/`. Never store API keys, passwords, PATs, service-role credentials, or encryption keys in this repository, logs, screenshots, or chat.

## Runtime environment

Required Vercel server-side configuration:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL=https://veltora-global.vercel.app`
- `ADMIN_SECRET_PASSWORD`
- `ADMIN_SESSION_SECRET` (at least 32 characters)
- `SUPABASE_CRON_SECRET` (synchronized with `veltora_agent_worker_cron_secret` in Supabase Vault)

Keep `ALLOW_PAID_AI=false`. A provider API key is not permission to incur paid usage. AdSense configuration is enabled in Supabase site settings, but the loader remains consent-gated; publisher approval and actual ad serving must be verified separately.

## Affiliate credential encryption and CJ connection

`AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` is not required as a Vercel environment variable. The application retrieves the 32-byte AES-256-GCM key from Supabase Vault through the service-role-only `get_affiliate_credentials_encryption_key()` RPC. The function is restricted to `service_role`; ordinary users and public storefront requests cannot retrieve the key.

The current CJ credential row is stored in the current `v1` encrypted format and is marked `connected` (verified 2026-12-26 15:30 UTC). The CJ feed sync completed successfully at that time: 53 existing provider products were reviewed/refreshed, one joined advertiser was recorded, and no new product rows were needed. Two failed ingestion tasks from 2026-12-24 record an earlier invalid-token incident; they are historical failures, not evidence that the latest connection is still broken. Keep those records as audit history.

The owner-only Admin credential form is the approved way to replace provider credentials. Never paste provider secrets into chat.

## Admin, agent and scheduler configuration

- Admin sessions use a signed, server-checked cookie and expire after 30 minutes.
- The scheduled worker secret is synchronized between Vercel Production and Supabase Vault.
- The only recurring scheduler is Supabase Cron: it calls `https://veltora-global.vercel.app/api/agent-run` every 15 minutes. Vercel Cron is intentionally disabled to prevent duplicate worker runs.
- The GitHub Actions workflow `.github/workflows/daily_autonomous_bot.yml` is manual-dispatch only; it is not a second recurring scheduler.
- The worker processes up to three queued tasks per run. The latest observed cron invocation at 2026-12-26 16:30 UTC returned HTTP 200 and processed one task. Nine specialist handoffs created at that same run were newly queued and were not yet overdue.
- At the latest database snapshot, 14 of 17 agents were enabled. Social Media is paused until official OAuth is connected. Developer Agent is paused pending an owner-approved code workflow. Supplier Verification is not applicable to the affiliate-only model.
- Three medium-risk CJ advertiser proposal requests were pending owner review. A proposal is not an application: no advertiser application is submitted automatically. EPC is a publisher-performance signal, not the commission rate.

## Verified Production data — 2026-12-26

Read-only Supabase Production checks:
- 53 product records, all in affiliate mode; 42 published and 11 held as drafts.
- All 42 published products have HTTPS affiliate destinations and exact-link verification timestamps.
- The published catalogue currently contains one advertiser only: Abelssoft Int, in Computer & Electronics / Computer Software. Do not describe the current catalogue as a broad multi-advertiser marketplace yet.
- 13,197 product/country evidence rows: 10,164 current `available` rows across 242 country/territory codes and 3,033 `unknown` rows. The CJ Product Feed API evidence confirms advertiser service-area eligibility for the exact product and country; it does not guarantee postal-code delivery, item-level stock, shipping cost or delivery time.
- The Bangladesh storefront returned 24 matching products in the live check on 2026-12-26. A current Bangladesh product detail page returned HTTP 200.
- One CJ advertiser programme is active and approved. The programme commission percentage is not populated with a verified rate; all 53 product-level `commission_rate` values are null. Treat commission terms as unknown until confirmed in the official CJ programme terms. Never infer a commission rate from EPC.
- 13 tracked affiliate outbound clicks total, including 10 in the latest seven days. No affiliate conversion or commission records have been received yet. Clicks are not sales.
- The last recorded Google analytics data is a dated OpenSEO snapshot, not a live GA4 service-account connection. The live GA4 API reports missing `GOOGLE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_CLIENT_EMAIL` plus `GOOGLE_PRIVATE_KEY`). Search Console is connected; the latest saved query snapshot had 3 impressions and 0 clicks. Do not present snapshot values as live API results.
- AdSense is enabled in site settings. `/ads.txt` returns HTTP 200 with the configured Google publisher record. The AdSense loader is rendered only after explicit advertising consent. Account approval and actual ad serving are not confirmed by these checks.

The public catalogue uses bounded keyset pagination. Shared caching is intentionally disabled because results are country-specific; this prevents cross-market data leakage. Do not invent products, approvals, stock, delivery guarantees, commission rates or revenue.

## Production smoke tests and release

Verified against the Production deployment on 2026-12-26:
- Vercel deployment `dpl_FxUZ9ewPYjy7zNeFYzWbiXdHcNUw` was `READY`, built from GitHub `main` commit `448b743a6ad0dae428582ada067da021f9096703`.
- GitHub CI completed successfully: `npm ci`, all 351 Node tests, and `next build` passed.
- Credential-free Production smoke tests passed: homepage HTTP 200; security response headers present; `/robots.txt`, `/sitemap.xml`, and `/ads.txt` HTTP 200; unauthenticated `/api/admin` denied with HTTP 401; unauthenticated `/api/auth` correctly reported no session; unauthenticated logout was denied.
- The Admin page returned HTTP 200 and carries `noindex, nofollow`. Authenticated Admin dashboard interactions were not exercised in this read-only check.
- No affiliate redirect was followed during the audit, so no artificial affiliate click was generated.
- The audit made no production product, partner, commission, ad-consent, network-approval, or user-data changes.

## Remaining business-readiness gaps

1. Broaden the advertiser portfolio through genuinely joined and approved CJ programmes. Until then, the storefront is a real but narrow single-advertiser software catalogue.
2. Confirm each advertiser's official commission rate, cookie window, geography restrictions and programme terms before treating the programme as commercially evaluated.
3. Configure read-only GA4 service-account access if live analytics-agent reporting is required; do not paste credentials into chat.
4. Confirm AdSense publisher approval and actual ad serving in the Google account; an enabled setting and valid `ads.txt` are not proof of approval or revenue.
5. Review the three pending advertiser proposals in the Admin Approval Center. Owner approval is required before any external application is submitted.

Keep the affiliate-only model: seller checkout, payment, fulfilment and returns remain with the merchant; Veltora does not collect customer payments. Do not publish the secondary Netlify site as part of this Production scope.
