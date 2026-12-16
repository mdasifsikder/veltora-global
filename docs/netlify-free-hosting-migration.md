# Veltora Global — Hosting operations

## Active production host

Vercel is the canonical Production host: `https://veltora-global.vercel.app`. The existing Vercel project remains connected to GitHub repository `mdasifsikder/veltora-global`.

Netlify is used only for pull-request Deploy Previews and its optional GeoIP preview edge function. Netlify is not the Production host, and this project is not being migrated away from Vercel.

- Production build: `npm run build`
- Framework: Next.js App Router
- Runtime: Node.js 22
- Production hosting: existing Vercel project
- Preview fallback: Netlify Deploy Previews, when available
- Supabase remains the database and its `pg_cron` job is the sole recurring worker scheduler. It calls the Vercel Production `/api/agent-run` endpoint every 15 minutes. Vercel Cron is disabled to prevent duplicate execution.

## Free-plan operating limits

The Vercel Hobby plan has deployment and usage limits. Do not purchase an upgrade or enable paid hosting without the owner's explicit approval. Netlify Free credits affect only the optional Netlify preview integration, not the Vercel Production host.

A ready Deploy Preview does not bypass this limit: validate the exact release candidate, respect the current hosting plan, and do not repeatedly trigger builds or bypass deployment limits.

## Production release checklist

1. Confirm the latest release-branch GitHub CI run passes `npm ci`, `npm test`, and `npm run build`.
2. Confirm the exact Vercel Preview deployment is Ready. Vercel Deployment Protection may require the owner's signed-in session for authenticated smoke tests.
3. Verify Vercel runtime configuration without exposing values in logs or chat.
4. Affiliate credential encryption is retrieved from Supabase Vault through the service-role-only RPC; `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` is not required as a runtime environment variable.
5. Keep `SUPABASE_CRON_SECRET` synchronized with Supabase Vault. Supabase Cron calls the canonical Vercel `/api/agent-run` endpoint every 15 minutes; do not add a second Vercel Cron schedule.
6. Verify Admin sign-in, protected Admin APIs, CJ API connectivity, country-specific storefront behavior, and affiliate click redirects.
7. Apply only reviewed pending migrations during the coordinated release, then publish one Production deploy after the owner explicitly approves the exact tested candidate.

## Environment variables

See `README.md`, `.env.example`, and `docs/production-runtime-configuration.md` for the current Vercel variable list. Copy secrets only between their secure provider dashboards; never paste them into GitHub, this chat, or source files.

## Known release blockers

- The exact release candidate must pass CI and its Vercel Preview must be Ready. Owner-authenticated checks can be completed after the first Production release without exposing credentials in chat.
- The Admin password and Gemini API key must be rotated if the previous values were temporary or exposed. Keep paid AI disabled.
- The old CJ encrypted credential row is unreadable under its previous key. The owner-only Admin replacement flow now encrypts new credentials using the Supabase Vault key; the owner must re-enter the complete official CJ fields and pass the provider connection test.
- CJ advertiser relationship approval, tracking-link verification, and country availability are separate publication gates.
- Production currently has 53 affiliate-mode draft products, 0 published products, and 0 country-market availability rows. Do not fabricate listings or publish products without real evidence.
