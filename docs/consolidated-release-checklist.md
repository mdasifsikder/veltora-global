# Veltora Global — Final release gate

## Candidate currently prepared

- Release PR: https://github.com/mdasifsikder/veltora-global/pull/146
- Branch: `audit/migration-history-reconciliation`
- Exact candidate SHA is the current head of PR #146; use only the `Veltora CI` result attached to that exact head.
- GitHub CI must pass `npm ci`, `npm test`, and `npm run build` on the exact PR head; an older commit's green check is not sufficient.
- The Vercel Preview must be **READY** for the exact PR head. Older Preview URLs are not proof for a newer commit.
- PR #147 storefront styling and searchable 249-country selector are included.
- PR #148 bounded catalog keyset pagination is included, with a category-aware cursor request and pagination suppressed while full-text server search is active.
- No Production merge, deployment, product publication, advertising activation, or external social posting has been performed.

## Source and database reconciliation

- All 36 migrations recorded in Production Supabase history are restored to the active repository migration directory with exact version/name pairs and SQL recovered from `supabase_migrations.schema_migrations`.
- The duplicate pending Consumer Psychology seed was archived because the equivalent seed is already applied in Production.
- One reviewed migration remains pending: `20261214120000_enforce_affiliate_only_product_mode.sql`. It is intentionally not applied during preparation.
- The public storefront uses the bounded keyset RPC through server-only `adminDb()`; the RPC is executable only by `service_role`. Catalog requests are capped at 100 rows (48 by default); shared caching stays disabled because responses vary by country and must not leak between markets.
- Vercel's `NEXT_PUBLIC_SITE_URL` is set to `https://veltora-global.vercel.app`. Netlify is retained only for optional PR Deploy Previews and GeoIP preview testing.
- Affiliate credential encryption now obtains the AES-256-GCM key from Supabase Vault through the restricted service-role RPC. The key was verified to exist; its value was never printed or copied into the repository. The old environment-variable key is not used by the release code.

## Production facts — read-only audit

- Products: 53 total, all affiliate mode, 0 published.
- Product-market availability rows: 0.
- Affiliate partners: 0; affiliate clicks: 0; conversions: 0.
- Ads/AdSense: disabled, no publisher client or slot IDs.
- Supabase Cron: corrected to call the canonical Vercel Production endpoint every 15 minutes. The previous Netlify target was returning HTTP 503. Vercel's duplicate daily Cron has been disabled. Keep paid AI disabled and external publishing actions approval-gated.

## Remaining owner and business gates

- Vercel Preview is protected by Deployment Protection. Automated CI and build checks pass; owner-authenticated Admin sign-in and private settings confirmation can be completed immediately after the one-click Production release.
- After release, confirm the Admin password privately in the secure Admin sign-in flow. Never send it in chat.
- The existing CJ credential record still has a decryption/authentication error. The code now has an explicit **Replace old encrypted credentials** recovery option that writes with the Supabase Vault key. The owner must re-enter every official CJ field (PAT, CID, PID) through Admin and then pass the live CJ connection test. Do not paste credentials into chat.
- No joined/approved advertiser programs or market evidence are currently recorded. A CJ publisher account being approved does not mean a specific advertiser relationship is joined. Awin status remains unverified; Impact Marketplace access was declined, though direct brand applications may still be possible.
- Keep all products unpublished until a real advertiser relationship, provider-issued tracking link, merchant destination, currency, country availability and current stock evidence pass verification.
- Rotate the Gemini key before any future use if the earlier diagnostic exposure has not already been remediated. Keep `ALLOW_PAID_AI=false`.
- Keep advertising disabled until the publisher account, IDs, consent and policy checks are verified.
- Do not purchase a hosting upgrade or paid AI/API service without explicit approval.

## Publication rule

The release candidate is validated only when its exact PR head has a successful CI run and a Ready Vercel Preview. The technical release safeguards, worker endpoint, scheduler frequency and secret alignment are prepared. Admin password confirmation and live CJ account reconnection are owner setup steps after publication; real affiliate programs and market evidence are required before publishing product listings, not before opening the affiliate-only storefront. The live Production site remains unchanged until the owner presses the final Publish/Merge action.
