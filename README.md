# Veltora Global

Veltora is an affiliate product-discovery website. Visitors browse selected products and are sent to the merchant's own product page through a verified affiliate link. The merchant owns checkout, payment processing, fulfilment, shipping, returns and customer support. Veltora does not take customer payments or create customer orders.

## Local development

1. Install Node.js 20 or newer.
2. Run `npm ci`.
3. Copy `.env.example` to `.env.local` and fill the required values.
4. Run `npm run dev`.

## Required production configuration

Set these values in Netlify > Site configuration > Environment variables:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/public key.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only service-role key; never use a NEXT_PUBLIC prefix.
- `ADMIN_SECRET_PASSWORD`: a long, unique owner password.
- `ADMIN_SESSION_SECRET`: at least 32 random characters for signing HttpOnly sessions.
- `CRON_SECRET`: a different long random secret for scheduled worker requests.
- `NEXT_PUBLIC_SITE_URL`: `https://veltora-global.netlify.app` (the canonical production origin).

Never commit real secrets to this repository or share them in public issues.

## Database setup

The implementation targets the existing Veltora Supabase database whose `products.id` is UUID. Apply the migrations in timestamp order:

1. `20261204100000_secure_affiliate_platform.sql`
2. `20261204110000_limit_public_product_columns.sql`
3. `20261204120000_affiliate_conversion_ledger.sql`

The first migration preserves historical order and lead rows but removes public access to orders, customer leads, agent logs and private management tables. It creates the affiliate partner registry, outbound-click log and CEO task queue. Existing product rows default to unpublished because no existing affiliate destination is assumed valid.

The second migration exposes only catalog display columns to anonymous visitors. Supplier cost, selling price and internal operational fields remain private. The third migration creates a service-role-only ledger for network-reported commissions.

Do not deploy the admin panel until the migrations have been applied to the same database used by Netlify and the server-only service role key and owner session secrets are configured.

## Affiliate income

- Join affiliate programs directly and wait for approval.
- Use the exact product deep link and tracking format supplied by each network. A generic merchant homepage/search URL is not proof of tracking.
- Add only real partner programs and real product listings in the admin panel.
- Keep products unpublished until the exact destination and tracking link are verified.
- Veltora records outbound clicks. Commission income must be reconciled against affiliate-network conversion reports; clicks are not income.
- No sales, commissions, reviews, supplier verification, shipping claims or income targets are fabricated.

## Scheduled worker

The GitHub Actions workflow `.github/workflows/daily_autonomous_bot.yml` calls `/api/agent-run` every 5 minutes. The worker is authenticated with `CRON_SECRET`, obeys the persistent owner Emergency Stop, discovers CJ advertiser prospects, syncs joined/active CJ product feeds and images, applies a strict product publication gate, and syncs CJ commission records. Marketing/content tasks remain drafts until a supported social publishing integration is connected. External advertiser approval, social-account verification and withdrawals remain provider/owner-controlled.

## Validation

GitHub Actions runs `npm ci`, `npm test` (provider adapter conformance tests), and `npm run build` on pull requests. Database migrations, environment secrets, authenticated live-provider tests and Netlify production deployment are verified separately.


## Embedded seller checkout

The storefront opens checkout inside Veltora only when a product has a valid HTTPS `checkout_url` and `checkout_embed_enabled=true`. The owner must confirm that the merchant explicitly permits embedding. Many merchants block iframe embedding or require an official checkout API/SDK; those sellers remain unavailable for in-site checkout until an approved integration exists. Veltora never imitates a seller payment form, collects payment credentials, or bypasses merchant security. Apply migration `20261205100000_merchant_embedded_checkout.sql` before deploying this feature. The browser may refuse an iframe when the merchant sends frame-blocking headers; test each merchant integration before publishing the product.
