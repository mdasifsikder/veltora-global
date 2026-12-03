# Project memory

## Product intent & audience

- VELTORA — global automated dropshipping/affiliate/ad-monetized e-commerce platform on Next.js; goal is high buyer trust and autonomous commission + ad income.
- 6 categories: All, Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI. Worldwide audience; multilingual + photo search.

## Brand personality & voice

- Polished, trustworthy world-class retail storefront with an autonomous, always-on AI-driven feel; conversion/trust-focused.

## Visual design & UX direction

- Green trust strip above header with 4 badges (256-bit SSL, 30-day money-back, insured express shipping to 180+ countries, buyer protection); badges repeated on product cards and checkout.
- Star ratings with verified review counts on products; live global order ticker ("Sarah from London just ordered...") in corner.
- Currency switcher in header (USD/EUR/GBP/CAD, instant conversion; checkout settles in USD).
- Policies page includes About & Contact section plus affiliate/ad disclosure; footer links policies + support prominently.
- Ad placements: top + bottom of homepage, `/track` — invisible until env IDs set, so no broken layout.
- Product images: real fast-loading studio photos only, no placeholder generators; graceful fallback if an image fails; Base64 uploads from admin.

## Decisions, constraints & rationale

- Data layer: Supabase (products, orders, customers, agent-history tables; seeded 10 products, 2 per category).
- Pricing: `selling_price = supplier_price * 1.45` (45% net commission), auto-applied in `/api/agent-run` and `/api/smart-search` for both discovered and manually added products.
- Products support optional `affiliate_url`: shows "View at Partner" button when set, else direct checkout. Agents discover both product types.
- Checkout methods: Global cards, PayPal/Payoneer, Apple Pay/Google Pay, Crypto (USDT). Instant receipt `VLT-XXXXX`; `net_profit` logged to Supabase on orders.
- `components/AdBanner.js` activates via `NEXT_PUBLIC_ADSENSE_ID` / `NEXT_PUBLIC_MONETAG_ZONE_ID` env vars.
- Admin (`/admin`): revenue/net-profit/order/customer analytics, product CRUD with photo upload + affiliate URL fields, order status updates, courier tracking number entry (17TRACK verify link), last 20 AI agent run logs.
- Orders persist tracking code, product name, payment method. `/track` shows live status via 17TRACK.
- Automation: GitHub workflow calls deployed site's agent endpoint every 2 hours; requires `VELTORA_SITE_URL` secret.
- Full `npm run build` passes with zero errors; audit-all-files discipline expected for changes.

## Open questions & assumptions

- Stripe real card processing is NOT wired: needs user's own Stripe secret key (user was given instructions/dashboard link). Until then card checkout runs via non-Stripe flow.
- `VELTORA_SITE_URL` secret not yet set by user; production automation won't run until it is.
- AdSense/Monetag env IDs not yet provided; banners hidden until set.
- Admin auth remains simple password login; user hasn't specified stronger requirements.
- Assumed Supabase connection/env vars are provisioned in the environment.