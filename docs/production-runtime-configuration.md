# Production runtime configuration notes

This file records operational requirements only. Never store API keys, passwords, PATs, service-role credentials, or encryption keys in this repository.

## Netlify runtime

The canonical production host is `https://veltora-global.netlify.app`. After changing environment variables, a new deploy is required before the running functions receive the updated values. Do not change hosting providers as part of routine fixes.

Required server-side variables:
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_SECRET_PASSWORD`
- `ADMIN_SESSION_SECRET` (at least 32 characters)
- `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` (preserve the existing 32-byte key exactly)
- `SUPABASE_CRON_SECRET` (must match the value stored in Supabase Vault)

Optional provider variables:
- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
- `SAMBANOVA_API_KEY`
- `GEMINI_API_KEY` (ignored unless `ALLOW_PAID_AI=true`)

Cost control:
- `ALLOW_PAID_AI` defaults to `false`; do not enable it for free-only operation.
- Free provider quotas and terms can change. Use only a provider/model that explicitly shows a free tier and do not enable billing or purchase credits.

Public configuration:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL=https://veltora-global.netlify.app`

The GitHub Actions worker workflow is manual-dispatch only. Its `VELTORA_SITE_URL` and `CRON_SECRET` secrets are optional recovery-workflow settings, not the recurring production scheduler configuration.

## Affiliate credential handling

CJ credentials must be stored encrypted in the Supabase affiliate credential vault. A successful save is not proof of provider authentication; the CJ connection test must pass before product import is enabled. Never rotate the encryption key unless there is a tested re-encryption plan for all stored credentials.

## Production verification still required

- Confirm the latest GitHub CI and Netlify Deploy Preview are successful.
- Publish the consolidated Production deploy only when the Netlify Free credit balance permits it.
- Verify Admin sign-in and protected Admin APIs against the Production host.
- Verify the CJ Product Feed API connection using the saved encrypted credentials.
- Verify the Supabase scheduled worker targets the live Netlify host and returns HTTP 200.
- Verify only approved advertiser feeds and independently verified tracking links are used.
- Keep products unpublished until current country-specific availability and tracking links are verified.
- Do not treat a successful Preview or GitHub status as proof that Production has been published.


## Read-only Production audit — 2026-12-14

- The published Netlify deploy is still commit `21c7dfb`, created on 2026-12-11. The current GitHub `main` commit is newer; the storefront API fix and PR #145 are not in the published deploy.
- The `ADMIN_SECRET_PASSWORD` environment variable is present and its recorded update time (2026-12-11 04:28 UTC) is before the published deploy time (2026-12-11 14:52 UTC). Therefore this audit did **not** find evidence that the password update was waiting for a redeploy. The deployed auth route compares the submitted password exactly; HTTP 401 means the submitted value does not match the configured value (or the request did not contain a valid password string). Do not reset or weaken authentication based on guesswork.
- `ADMIN_SESSION_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` were updated after the published deploy. A new deploy is required before the deployed functions receive those updated values.
- `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` is absent from the current Netlify environment-variable inventory. Supabase Vault contains only the scheduled-worker secret, not an affiliate encryption key. The CJ credential record is marked `error`, and the current configuration provides no confirmed working decryption key. Do not generate or set a replacement key until the original is located; if it is irrecoverable, the owner must deliberately replace the encrypted credential record and re-enter every required provider field after a new 32-byte base64 key is configured.
- The Netlify environment-variable write operation returned HTTP 403 during this audit, so no environment variable was changed. No Netlify deploy or Production publish was started.
- GitHub Actions validation on the audit branch completed successfully: `npm ci`, `npm test`, and `npm run build`.


## Consolidated audit branch readiness — 2026-12-14

- Prepared branch: `audit/migration-history-reconciliation`; latest validated code commit: `e19e6dc3d15edd060f693ae181d310862deef68a`.
- GitHub Actions completed `npm ci`, `npm test` (**174 passed, 0 failed**) and `npm run build` successfully.
- Active migration files were compared directly with the connected Production migration history: **26/26 applied versions have exact filename matches**, with no duplicate active versions. The repository-only baseline is separate; two reviewed migrations remain pending and unapplied.
- Admin affiliate-program list now uses stable, bounded pagination (200 records per page) instead of stopping at the first 200.
- No current-branch Netlify Deploy Preview or Production deployment was started. The Production deploy remains on the older commit until Netlify build credits are available.
- Current data audit: 53 products, all affiliate-mode drafts; 0 published; 0 verified tracking links; 0 country-market evidence rows; no affiliate program rows are currently approved/joined.
- CJ publisher account is approved at the account level, but its credential record cannot authenticate/decrypt (provider test reports an authentication/decryption error). `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` is absent from both site-level and team-level Netlify environment inventories. Do not fabricate a key or try random values. If the original key cannot be recovered, owner re-entry of CJ credentials is required after a new secret key is deliberately configured.
- No affiliate product may be published until the CJ credential issue is resolved, a specific advertiser program is confirmed joined/approved, real tracking URLs are verified, and current country-specific availability evidence is saved.

- A separate privilege audit verified all 18 public/private tables have RLS enabled and no `anon` or `authenticated` SELECT, INSERT, UPDATE or DELETE grants. The advisor's no-policy findings remain informational; keep those tables server-only.

## Latest consolidated Preview verification — 2026-12-14

- Latest candidate commit: `7fc979ecc50559334bbb0c5a4c8253b356e186f5` on `audit/migration-history-reconciliation`.
- GitHub Actions run #641 completed successfully: `npm ci`, `npm test` (**181 passed, 0 failed**) and `npm run build`.
- Vercel status and Netlify Deploy Preview #146 are successful/Ready. Netlify secret scan found no repository secret matches.
- Latest Preview homepage loads. `/admin` displays the secure owner sign-in screen. `GET /api/auth` returns `authenticated:false` without a session; protected `GET /api/admin?type=overview` returns 401 as expected.
- `GET /api/storefront-products?country=BD` returns HTTP 200 with zero products; this is expected until listings satisfy affiliate publication evidence checks.
- `GET /api/agent-run` and `GET /api/support-chat` both return 405 by design. The agent worker is POST-only; support chat requires POST.
- Admin UI now returns the owner to sign-in when a protected Admin API returns 401 due to an expired session. The related regression tests pass. No owner password was submitted; a real authenticated Preview login remains unverified.
- No Production deploy, Production migration, or live data mutation occurred.

## Runtime variable inventory — read-only check, 2026-12-14

- Present: `ADMIN_SECRET_PASSWORD`, `ADMIN_SESSION_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_CRON_SECRET`, public Supabase configuration, and `NEXT_PUBLIC_SITE_URL`.
- Missing: `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY`. The existing CJ encrypted credential record cannot be treated as usable until the original key is recovered or the owner deliberately re-enters credentials after an approved key replacement.
- `GEMINI_API_KEY` is present but is currently configured as a non-secret environment variable. Keep `ALLOW_PAID_AI=false`; secure the key as a secret and rotate it before any future paid-AI enablement. Do not print or commit its value.
- No environment variable was modified during this inventory. The earlier environment write attempt returned HTTP 403; do not repeatedly retry or bypass that restriction.

## Immediate release blockers

- Owner-approved Admin sign-in and authenticated Admin API checks on the final Preview.
- Recover or deliberately replace the affiliate credential encryption key, then re-enter and test CJ credentials; confirm advertiser program approval and verified tracking URLs.
- Secure the Gemini key as a secret before any paid-AI use; keep paid AI disabled for the free-first launch.
- Configure and verify an approved support-chat provider if live AI replies are required; a missing provider correctly returns an unavailable response.
- Add a shared/distributed rate limiter before high-traffic support-chat operation.
- Confirm hosting credits are available, re-check pending migrations, and obtain explicit owner approval before one coordinated Production release.
