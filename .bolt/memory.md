# Project memory

## Product intent & audience

- VELTORA — global dropshipping/affiliate e-commerce storefront built on Next.js.
- Sells across 6 categories: All, Fashion & Shirts, Tech Gadgets, Watches & Luxury, Home & Lifestyle, Software & AI.
- Audience is worldwide; checkout and courier tracking must work globally; search supports multilingual queries (e.g., Bangla, English) and photo upload.

## Brand personality & voice

- Polished, trustworthy retail storefront ("VELTORA") with an autonomous, always-on business feel driven by AI agents.

## Visual design & UX direction

- Product images must be real, fast-loading photos — never placeholder generators (`loremflickr`, `pollinations`, broken `placehold.co`); support Base64 `data:image` uploads from the admin.
- Image loading should gracefully fall back to a valid photo if one fails.
- Storefront: category filter buttons that each show exactly their own products (exact filtering, no fuzzy matching).
- `/track` shows live order status via 17TRACK links.
- Admin (`/admin`): password login, product CRUD with photo upload, order status updates, agent activity view.
- SEO: active `robots.js` and `sitemap.js` with working site URL.

## Decisions, constraints & rationale

- Data layer: Supabase. Tables were missing entirely and were created: product catalog, orders, customers, agent-history. DB was seeded with 10 products (2 per category) using real photos.
- Pricing rule: 45% commission — `selling_price = supplier_price * 1.45`.
- AI: `gemini-2.5-flash` used by `/api/agent-run` (product discovery) and `/api/smart-search` (multilingual + image search); both must attach real photos and never delete existing products on insert.
- Automation: `.github/workflows/daily_autonomous_bot.yml` calls the deployed site's agent endpoint every 2 hours; requires a repo secret `VELTORA_SITE_URL` (user must set after deploy) — unresolved deployment dependency.
- Orders save tracking code, product name, and payment method so tracking works.
- Nested/duplicated workflow files (14) were removed; nested duplicate folder structure cleaned.
- Full `npm run build` passes with zero errors; audit-all-files discipline is expected for changes.

## Open questions & assumptions

- `VELTORA_SITE_URL` repo secret not yet set by user; automation won't run in production until it is.
- Admin password handling details not specified by user; assume simple password auth is acceptable for now.
- Assumed Supabase connection/env vars are provisioned in the environment.