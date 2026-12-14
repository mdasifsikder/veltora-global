# Production runtime configuration notes

This file records operational requirements only. Never store API keys, passwords, PATs, service-role credentials, or encryption keys in this repository.

## Netlify runtime

The canonical production host is `https://veltora-global.netlify.app`. After changing environment variables, a new deploy is required before the running functions receive the updated values. Do not change hosting providers as part of routine fixes.

Required server-side variables:
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_SECRET_PASSWORD`
- `ADMIN_SESSION_SECRET` (at least 32 characters)
- `AFFILIATE_CREDENTIALS_ENCRYPTION_KEY` (optional legacy override only; normal operation retrieves the 32-byte key from Supabase Vault through a service-role-only RPC)
- `SUPABASE_CRON_SECRET` (must match the value stored in Supabase Vault)

Optional provider variables:
- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
- `SAMBANOVA_API_KEY`
- `GEMINI_API_KEY` (ignored unless `ALLOW_PAID_AI=true`)

Cost control:
- `ALLOW_PAID_AI` defaults to `false`; do not enable it for free-only operation.
- Free provider quotas and terms can change. Use only a provider/model that explicitly shows a free tier and do not enable billing or purchase credits.

Public configuration:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL=https://veltora-global.netlify.app`

The GitHub Actions worker workflow is manual-dispatch only. Its `VELTORA_SITE_URL` and `CRON_SECRET` secrets are optional recovery-workflow settings, not the recurring production scheduler configuration.

## Affiliate credential handling

CJ credentials are encrypted with AES-256-GCM. The encryption key is generated and stored inside Supabase Vault; the server retrieves it only through a `service_role`-restricted RPC. The environment variable is an optional legacy override. Existing ciphertext encrypted with an unavailable prior key cannot be decrypted; the owner must re-enter all three CJ fields (PAT, Publisher CID and Property PID) together. The credential save endpoint safely replaces the old ciphertext only when the complete CJ field set is supplied. A successful save is not proof of provider authentication; the CJ connection test must pass before product import is enabled.

## Production verification still required

- Confirm the latest GitHub CI and Netlify Deploy Preview are successful.
- Publish the consolidated Production deploy only when the Netlify Free credit balance permits it.
- Verify Admin sign-in and protected Admin APIs against the Production host.
- Verify the CJ Product Feed API connection using the saved encrypted credentials.
- Verify the Supabase scheduled worker targets the live Netlify host and returns HTTP 200.
- Verify only approved advertiser feeds and independently verified tracking links are used.
- Keep products unpublished until current country-specific availability and tracking links are verified.
- Do not treat a successful Preview or GitHub status as proof that Production has been published.
