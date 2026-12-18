# Veltora Global

Veltora is an affiliate product-discovery website. Visitors browse selected products and are sent to the merchant's own product page through a verified affiliate link. The merchant owns checkout, payment processing, fulfilment, shipping, returns and customer support. Veltora does not take customer payments or create customer orders.

## Live website addresses

- **Vercel:** https://veltora-global.vercel.app — canonical Production deployment.
- **Netlify:** https://veltora-global.netlify.app — secondary deployment target; verify its release before describing it as synchronized with Production.

Both addresses belong to this project. They must be kept on the same approved release before they are described as synchronized; do not publish an unverified or incomplete release to either address.

## Local development

1. Install Node.js 22 (the CI and Netlify build runtime).
2. Run `npm ci`.
3. Copy `.env.example` to `.env.local` and fill the required local values.
4. Run `npm run dev`.

## Production configuration

The canonical production host is Vercel: `https://veltora-global.vercel.app`. Set production variables in the Vercel project's Environment Variables. Netlify is a secondary deployment target and must not be described as canonical unless the owner explicitly changes the production-domain decision.

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/public key.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only service-role key; never use a NEXT_PUBLIC prefix.
- `ADMIN_SECRET_PASSWORD`: a long, unique owner password.
- `ADMIN_SESSION_SECRET`: at least 32 random characters for signing HttpOnly sessions.
- `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY`: the existing 32-byte base64 key used to encrypt affiliate credentials; preserve it exactly.
- `SUPABASE_CRON_SECRET`: must match the secret stored in Supabase Vault for the scheduled worker.
- `NEXT_PUBLIC_SITE_URL`: `https://veltora-global.vercel.app`.

Never commit real secrets to this repository or share them in public issues or chat. Changing the affiliate encryption key can make existing saved credentials unreadable.

The GitHub Actions worker workflow is manual-only. `VELTORA_SITE_URL` and `CRON_SECRET` are optional GitHub repository secrets only if an owner intentionally uses that manual recovery workflow; they are not the Supabase Cron production configuration.

## Database and migration safety

The existing Supabase database is already provisioned. Do not blindly run `supabase db push`, replay migrations, or modify migration history against the production database.

The repository's migration filenames currently contain duplicate timestamp prefixes, and several local migration names/versions do not match the remote migration history. This must be reconciled against the live schema before any future database migration is applied. The current application work must not assume that a SQL file is safe to replay merely because it exists in Git.

For a new environment, first prepare and review a clean, ordered baseline from the verified schema, then apply it to that separate environment and test it before considering production. Never reset or recreate the existing production database as a shortcut.

## Affiliate income and publication rules

- Join affiliate programs directly and wait for approval.
- Use the exact product deep link and tracking format supplied by each network. A generic merchant homepage/search URL is not proof of tracking.
- Add only real partner programs and real product listings in the admin panel.
- Keep products unpublished until the exact destination and tracking link are verified and current country availability evidence exists.
- Veltora records outbound clicks. Commission income must be reconciled against affiliate-network conversion reports; clicks are not income.
- No sales, commissions, reviews, supplier verification, shipping claims or income targets are fabricated.

## Scheduled worker

Supabase Cron is the sole recurring scheduler. The live production job runs every 15 minutes and calls the canonical Vercel `https://veltora-global.vercel.app/api/agent-run` endpoint. It authenticates with the Vault-backed `SUPABASE_CRON_SECRET`. The GitHub Actions workflow `.github/workflows/daily_autonomous_bot.yml` is manual-dispatch only; it is not a second recurring scheduler. The worker processes up to three queued tasks per run.

The worker obeys the persistent owner Emergency Stop, discovers CJ advertiser prospects, syncs only joined/active CJ product feeds, applies a strict product publication gate, and syncs CJ commission records. Marketing/content tasks remain drafts until a supported social publishing integration is connected. External advertiser approval, social-account verification and withdrawals remain provider/owner-controlled.

## Validation

GitHub Actions runs `npm ci`, `npm test` (the repository's Node.js regression and contract tests), and `npm run build` on pull requests and main-branch pushes. Database migration reconciliation, environment secrets, authenticated live-provider tests and Netlify secondary publication are verified separately.

## Embedded seller checkout

The storefront may open checkout inside Veltora only when a product has a valid HTTPS `checkout_url` and `checkout_embed_enabled=true`, and the owner has confirmed that the merchant explicitly permits embedding. Many merchants block iframe embedding or require an official checkout API/SDK; those sellers remain unavailable for in-site checkout until an approved integration exists. Veltora never imitates a seller payment form, collects payment credentials, or bypasses merchant security. Before enabling this feature, verify that the required schema is present in the target database and test each merchant integration; the browser may refuse an iframe when the merchant sends frame-blocking headers.
