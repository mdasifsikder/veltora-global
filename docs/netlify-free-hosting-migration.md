# Netlify hosting operations

## Active hosting target

Veltora Global's canonical host is `https://veltora-global.netlify.app`. The Netlify site is connected to GitHub repository `mdasifsikder/veltora-global`; deploy previews are used to validate pull requests before any Production release.

- Build command: `npm run build`
- Publish directory: `.next`
- Node.js runtime: 22
- Next.js App Router is served through Netlify's maintained OpenNext adapter.
- `netlify/edge-functions/storefront-market.js` passes Netlify's GeoIP country code to the storefront API as `x-market-country`.
- Supabase remains the database and its existing `pg_cron` job is the recurring worker scheduler.

## Free-plan operating limits

The Netlify Free plan has a monthly credit allowance and no production SLA. Check the team's Billing > Credit balance and billing-cycle reset date before scheduling a Production release. If the account has exhausted its credits, a Production deploy may be skipped; do not attempt repeated no-op deploys or purchase credits without the owner's explicit approval.

Deploy Previews and GitHub CI are used to validate changes while Production publication is blocked. A successful Preview is not evidence that Production has been updated.

## Production release checklist

1. Confirm the latest `main` commit has a successful GitHub CI run (`npm ci`, `npm test`, and `npm run build`).
2. Confirm the matching Netlify Deploy Preview is ready and test the changed routes.
3. Confirm the canonical Netlify production URL and environment variables are correct.
4. Use the Supabase Vault-backed `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` RPC; do not rotate or replace it casually. If an old ciphertext cannot be authenticated, re-enter all required provider fields before replacing that credential record.
5. Preserve the exact `SUPABASE_CRON_SECRET` value that matches Supabase Vault. The existing Supabase Cron job must continue to call the canonical Netlify `/api/agent-run` endpoint.
6. Verify Admin sign-in, protected Admin APIs, CJ API connectivity, country-specific storefront behavior, and affiliate click redirects.
7. Publish one consolidated Production deploy after the owner-approved changes are ready and the free credit balance permits it.

Do not migrate the project to Vercel. Do not change affiliate-network website verification or CJ promotional-property settings unless the owner explicitly approves the change.

## Environment variables

See `README.md` and `.env.example` for the current variable list. Copy secrets directly between provider dashboards; never paste them into GitHub, this chat, or source files.

## Known release blockers

- Netlify Production publication is currently blocked when the account credit limit is exhausted. A ready Deploy Preview does not bypass this limit.
- Supabase migration filenames and remote migration history must be reconciled before any future production schema migration. Never run `supabase db push` against the existing database until that audit is complete.
- CJ credentials must be stored in the encrypted vault and the CJ connection test must pass before product import. Advertiser relationship approval, tracking-link verification, and country availability are separate gates.
