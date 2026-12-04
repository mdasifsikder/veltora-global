# Veltora Global

Veltora is an affiliate product-discovery website. Visitors browse selected products and are sent to the merchant's own product page through an affiliate link. The merchant owns checkout, payment processing, fulfilment, shipping, returns and customer support. Veltora does not take customer payments or create customer orders.

## Local development

1. Install Node.js 20 or newer.
2. Run `npm ci`.
3. Copy `.env.example` to `.env.local` and fill the required values.
4. Run `npm run dev`.

## Required production configuration

Set these values in Vercel > Project > Settings > Environment Variables for Production (and Preview if required):

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/public key.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Server-only; never expose it as a NEXT_PUBLIC variable.
- `ADMIN_SECRET_PASSWORD`: a long, unique admin password.
- `ADMIN_SESSION_SECRET`: at least 32 random characters, used to sign HttpOnly admin sessions.
- `CRON_SECRET`: a different long random secret for the scheduled task worker.

Generate random secrets with a password manager or a secure local generator. Never commit real secrets to this repository.

## Database setup

Apply the SQL migration files in `supabase/migrations` to the same Supabase project, in timestamp order. The migrations `20261204100000_secure_affiliate_platform.sql`, `20261204110000_limit_public_product_columns.sql` and `20261204120000_affiliate_conversion_ledger.sql` establish the secure affiliate platform: public visitors can read only storefront-safe product columns, while supplier costs, product management, partner records, task queues, click records, conversion records, customer leads and historical orders are server-only.

The newest migration is a security boundary. Do not deploy the new admin panel without applying it and setting `SUPABASE_SERVICE_ROLE_KEY`. Existing payment/order tables are retained for historical compatibility but are no longer part of the Veltora customer journey.

## Scheduled worker

Add these GitHub Actions repository secrets in Settings > Secrets and variables > Actions:

- `VELTORA_SITE_URL`: the deployed site URL, e.g. `https://veltora-global.vercel.app`.
- `CRON_SECRET`: exactly the same value as the Vercel `CRON_SECRET`.

The workflow `.github/workflows/daily_autonomous_bot.yml` runs every 15 minutes and processes up to five queued tasks. The first worker supports read-only affiliate-link, catalog and click reports. Other commands remain in `needs_approval`; the worker does not invent links, publish products, change account settings or claim income.

## Affiliate income and product publishing

- Join affiliate programs directly and wait for approval.
- Use the exact product deep link and tracking format supplied by each network. A generic merchant homepage/search URL is not proof of tracking.
- Add only real partner programs and real product listings in the admin panel.
- Publish a product only after its destination and tracking parameters have been checked.
- Veltora records outbound clicks. Commission income must be imported or verified against the affiliate network's conversion reports and is not inferred from clicks.
- No sales, commissions, reviews, supplier verification, shipping claims or income targets are fabricated.

## Validation

GitHub Actions runs `npm ci` and `npm run build` on pushes to the implementation branch and pull requests. Database migration application and Vercel runtime configuration are separate deployment steps and must be verified in their respective dashboards.
