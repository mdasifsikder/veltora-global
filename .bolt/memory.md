# Project memory

## Product intent & audience

- VELTORA — global automated dropshipping/affiliate/ad-monetized e-commerce platform on Next.js; goal is high buyer trust and autonomous commission + ad income.
- 6 categories: All, Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI. Worldwide audience; multilingual + photo search.
- Two buyer segments: international (multi-currency) and local Bangladesh (bKash/Nagad/Bank).

## Brand personality & voice

- Polished, trustworthy world-class retail storefront with an autonomous, always-on AI-driven feel; conversion/trust-focused.

## Visual design & UX direction

- Green trust strip above header with 4 badges (256-bit SSL, 30-day money-back, insured express shipping to 180+ countries, buyer protection); badges repeated on product cards and checkout.
- Star ratings with verified review counts; live global order ticker in corner; currency switcher in header (USD/EUR/GBP/CAD, instant conversion; checkout settles in USD).
- Bangladesh local payment panels are color-coded per method (bKash/Nagad/Bank) and require a transaction ID (`trx_id`) before order completion.
- Policies page includes About & Contact + affiliate/ad disclosure; footer links policies + support.
- Ad placements: top + bottom of homepage, `/track` — invisible until env IDs set, so no broken layout.
- Product images: real fast-loading studio photos only, no placeholder generators; graceful fallback; Base64 uploads from admin.

## Decisions, constraints & rationale

- Data layer: Supabase (products, orders, customers, agent-history, plus a payment-settings store); seeded 10 products, 2 per category.
- Pricing: `selling_price = supplier_price * 1.45` (45% net commission), auto-applied and logged for all flows including hybrid checkout.
- Hybrid payment flow: international buyers pay via Payoneer payment link (buyer's currency) or Global Card; affiliate products route to partner checkout (`affiliate_url`).
- Local BD buyers: bKash/Nagad/Bank Transfer panels show admin-configured merchant numbers/bank details; `trx_id` saved with order and shown in admin for manual verification before shipping.
- Crypto/USDT checkout shows admin-configured wallet address.
- Admin (`/admin`): Payment Settings panel (Payoneer email/link, bKash/Nagad numbers, bank details, USDT wallet) editable without code; empty options auto-hidden from buyers. Plus revenue/net-profit analytics, product CRUD with photo upload + affiliate URL, order status updates, 17TRACK courier tracking, last 20 AI agent logs.
- `components/AdBanner.js` activates via `NEXT_PUBLIC_ADSENSE_ID` / `NEXT_PUBLIC_MONETAG_ZONE_ID` env vars.
- Automation: GitHub workflow calls deployed site's agent endpoint every 2 hours; requires `VELTORA_SITE_URL` secret.
- Full `npm run build` passes with zero errors; audit-all-files discipline expected for changes.

## Open questions & assumptions

- Stripe real card processing is NOT wired; card checkout runs via non-Stripe flow until user supplies their Stripe secret key.
- `VELTORA_SITE_URL` secret not yet set; production automation won't run until it is.
- AdSense/Monetag env IDs not yet provided; banners hidden until set.
- User still must fill in Admin Payment Settings (Payoneer link, bKash/Nagad numbers, bank details, USDT wallet) — local payment panels hidden from buyers until then.
- Admin auth remains simple password login; no stronger requirements specified.
- Assumed Supabase connection/env vars are provisioned in the environment.