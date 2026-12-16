# Veltora Global — Production runtime configuration

This is the current Vercel deployment configuration for `https://veltora-global.vercel.app/`. Never store API keys, passwords, PATs, service-role credentials, or encryption keys in this repository, logs, screenshots, or chat.

## Runtime environment

Required Vercel server-side configuration:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL=https://veltora-global.vercel.app`
- `ADMIN_SECRET_PASSWORD`
- `ADMIN_SESSION_SECRET` (at least 32 characters)
- `SUPABASE_CRON_SECRET` (synchronized with `veltora_agent_worker_cron_secret` in Supabase Vault)

Keep `ALLOW_PAID_AI=false`. A provider API key is not permission to incur paid usage. Ads remain disabled until a publisher account, client ID, slot IDs, consent and policy checks are verified.

## Affiliate credential encryption

`AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` is no longer required as a Vercel environment variable in the consolidated release. The application retrieves the 32-byte AES-256-GCM key from Supabase Vault through the service-role-only `get_affiliate_credentials_encryption_key()` RPC. The function is restricted to `service_role`; ordinary users and public storefront requests cannot retrieve the key.

Production Vault verification on 2026-12-16 confirmed that the key exists and is a 44-character base64 encoding of 32 bytes. The key value was not displayed, copied into source control, or sent to another provider.

The previous CJ credential row is still marked `error` because its ciphertext was created under a different/unavailable key. The owner-only Admin credential form now supports explicit replacement: enable **Replace old encrypted credentials**, re-enter every required official CJ field, save, and run the CJ API connection test. The old ciphertext is not silently decrypted or merged when replacement is selected. Never paste provider secrets into chat.

## Admin and provider security

- Rotate the Admin password if the previous value was temporary or exposed; never send it in chat.
- Rotate the Gemini key before any future use because it appeared in earlier diagnostic output. Keep paid AI disabled.
- The scheduled worker secret is synchronized between Vercel Production and Supabase Vault. The only recurring scheduler is Supabase Cron: it calls `https://veltora-global.vercel.app/api/agent-run` every 15 minutes. Vercel Cron is intentionally disabled to prevent duplicate worker runs. The GitHub recovery workflow is manual-dispatch only.
- Keep browser automation blocked until DNS, redirect, rebinding and private-network egress controls are in place.
- Do not enable a network or mark it connected until its official provider authentication, publisher/property identity, advertiser relationship and tracking behavior pass.

## Production data safeguards

Read-only Production audit:
- 53 product rows, all affiliate mode; 0 published.
- 0 country-market availability rows.
- 0 affiliate partners, 0 clicks and 0 conversions.
- AdSense remains disabled.

The public catalog uses bounded keyset pagination (48 rows by default, 100 maximum). Shared caching is intentionally disabled because results are country-specific; this prevents cross-market data leakage. Requests remain bounded to limit database work. An empty catalog is intentional until real approved affiliate programs, provider-issued tracking links, current country-specific availability evidence, price/currency and seller terms are verified. Do not invent products, approvals, stock or revenue.

## Release and deployment

- The current release candidate is PR #146 on `audit/migration-history-reconciliation`; it has not been merged or deployed to Production.
- The production worker's stale Netlify URL and mismatched cron bearer secret are corrected in the coordinated release configuration. The Supabase Cron job now targets the Vercel Production endpoint on a 15-minute schedule; the next Production deployment picks up the synchronized Vercel secret.
- Vercel Preview deployments are separate from Production. Preview protection may require the owner's Vercel session for authenticated smoke tests.
- No Production deployment, pending database migration, product publication, ad activation or external social posting is authorized by this preparation.
- Keep the affiliate-only model: seller checkout, payment, fulfilment and returns remain with the merchant; Veltora does not collect customer payments.
- A ready Deploy Preview does not bypass this limit: confirm hosting credits, complete exact-candidate tests, and obtain the owner's explicit publish approval before merging and deploying.
