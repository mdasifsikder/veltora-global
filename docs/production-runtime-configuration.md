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

- Prepared branch: `audit/migration-history-reconciliation`; latest validated code before this documentation-only update: `9277fe87343eadeef8d9873d232a449d7c8015e2`.
- GitHub Actions completed `npm ci`, `npm test` (**173 passed, 0 failed**) and `npm run build` successfully.
- Active migration files were compared directly with the connected Production migration history: **26/26 applied versions have exact filename matches**, with no duplicate active versions. The repository-only baseline is separate; two reviewed migrations remain pending and unapplied.
- Admin affiliate-program list now uses stable, bounded pagination (200 records per page) instead of stopping at the first 200.
- No current-branch Netlify Deploy Preview or Production deployment was started. The Production deploy remains on the older commit until Netlify build credits are available.
- Current data audit: 53 products, all affiliate-mode drafts; 0 published; 0 verified tracking links; 0 country-market evidence rows; no affiliate program rows are currently approved/joined.
- CJ publisher account is approved at the account level, but its credential record cannot authenticate/decrypt (provider test reports an authentication/decryption error). `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` is absent from both site-level and team-level Netlify environment inventories. Do not fabricate a key or try random values. If the original key cannot be recovered, owner re-entry of CJ credentials is required after a new secret key is deliberately configured.
- No affiliate product may be published until the CJ credential issue is resolved, a specific advertiser program is confirmed joined/approved, real tracking URLs are verified, and current country-specific availability evidence is saved.

- A separate privilege audit verified all 18 public/private tables have RLS enabled and no `anon` or `authenticated` SELECT, INSERT, UPDATE or DELETE grants. The advisor's no-policy findings remain informational; keep those tables server-only.
