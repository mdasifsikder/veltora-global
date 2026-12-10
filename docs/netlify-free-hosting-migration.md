# Netlify Free hosting migration (prepared, not deployed)

## Why this alternative exists

The connected Vercel team is on the Hobby plan. Vercel's current Terms of Service limit Hobby usage to personal or non-commercial use. Veltora Global is an affiliate-commerce project intended to generate revenue, so the Hobby deployment should be treated as development/testing only until the hosting plan is compliant.

Netlify's current public documentation says its Free plan allows commercial use, supports Next.js App Router, SSR, ISR and Route Handlers through its OpenNext adapter, and includes 300 monthly credits. The Free plan has no SLA and usage limits; monitor credits and do not assume production-scale capacity.

## What this repository now prepares

- `netlify.toml` uses Node.js 22 and the normal Next.js build.
- Netlify automatically applies its maintained OpenNext adapter for supported Next.js versions.
- `netlify/edge-functions/storefront-market.js` passes Netlify's GeoIP country code to the storefront API as `x-market-country`.
- The storefront API accepts both Vercel and Netlify country context.
- Supabase remains the database and existing `pg_cron` worker; no database migration or Vercel-specific data dependency is introduced by this preparation.

This PR does not create a Netlify site, connect an account, change DNS, deploy the site, or disable the current Vercel test deployment.

## Owner steps required before switching production

1. Create/sign in to a Netlify account and import GitHub repository `mdasifsikder/veltora-global`.
2. Confirm the build command is `npm run build`, publish directory is `.next`, and Node.js is 22. Netlify should auto-detect the Next.js OpenNext adapter.
3. Add the environment variables below in Netlify's site settings. Copy secret values directly between provider dashboards; never paste them into GitHub, this chat, or source files.
4. Set `NEXT_PUBLIC_SITE_URL` to the actual Netlify site URL (or a domain you own and have connected).
5. Replace the temporary `ADMIN_SECRET_PASSWORD` with a new private password. Generate a new `ADMIN_SESSION_SECRET`; do not reuse a temporary value.
6. Preserve the exact `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` used by the existing encrypted Supabase affiliate credentials, otherwise those stored credentials cannot be decrypted.
7. Preserve the exact `SUPABASE_CRON_SECRET` value that matches the secret stored in Supabase Vault. Update Supabase `cron.job` job 1's request URL from the Vercel domain to the actual Netlify site URL, while keeping its Authorization header sourced from Vault. No Netlify scheduled function is required.
8. If using the new `*.netlify.app` hostname, update the CJ promotional property and any affiliate-network website verification records only after the Netlify site is live and the owner approves the change. A custom domain already approved by CJ may avoid this re-verification.
9. Verify the Netlify deploy, admin login, country-specific storefront endpoint, affiliate click redirect, and CEO chat before changing any public links or retiring Vercel.

## Environment variable names

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL` (update to the Netlify URL)
- `ADMIN_PANEL_PATH`
- `ADMIN_SECRET_PASSWORD` (replace the temporary value)
- `ADMIN_SESSION_SECRET` (generate a new secret)
- `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` (copy the existing value exactly)
- `SUPABASE_CRON_SECRET` (must match Supabase Vault)
- `GEMINI_API_KEY`

`CRON_SECRET` is only needed if a separate Netlify/Vercel cron caller uses it; the current Supabase Vault-backed `pg_cron` worker uses `SUPABASE_CRON_SECRET`.

Optional free AI fallbacks require their own provider keys; no provider key values are currently configured for Groq, OpenRouter, Cloudflare Workers AI, or SambaNova.

## Current limitation

Until the owner connects Netlify and supplies the environment variables in its dashboard, this is only a tested configuration change in GitHub. No Netlify URL or production migration is claimed.
