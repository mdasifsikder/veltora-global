# Production runtime configuration notes

This file records operational requirements only. Never store API keys, passwords, PATs, service-role credentials, or encryption keys in this repository.

## Netlify runtime

The Netlify site is the intended host. After changing environment variables, a new deploy is required before the running functions receive the updated values.

Required server-side variables:
- SUPABASE_SERVICE_ROLE_KEY
- ADMIN_SECRET_PASSWORD
- ADMIN_SESSION_SECRET
- AFFILIATE_CREDENTIALS_ENCRYPTION_KEY
- SUPABASE_CRON_SECRET

Optional provider variables:
- GEMINI_API_KEY
- GROQ_API_KEY

Public configuration:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- NEXT_PUBLIC_SITE_URL

## Affiliate credential handling

CJ credentials must be stored encrypted in the Supabase affiliate credential vault. A successful save is not proof of provider authentication; the CJ connection test must pass before product import is enabled.

## Production verification still required

- Build and publish a fresh Netlify deploy after runtime variable changes.
- Verify admin sign-in and protected admin APIs.
- Verify the CJ Product Feed API connection.
- Verify the Supabase scheduled worker targets the live Netlify host.
- Verify only approved advertiser feeds and verified tracking links are used.
- Keep products unpublished until country availability and tracking links are verified.
