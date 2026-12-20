# Google Analytics and Search Console read-only connection

The Veltora Analytics Agent can read GA4 and Google Search Console without paid analytics tooling. This connector is read-only. It does not change tags, publish content, submit URLs, or modify account settings.

## Required Vercel environment variables

Configure these as encrypted Production environment variables:

- `GOOGLE_SERVICE_ACCOUNT_JSON`: the complete JSON key for a Google Cloud service account. Alternatively use `GOOGLE_CLIENT_EMAIL` and `GOOGLE_PRIVATE_KEY`.
- `GA4_PROPERTY_ID`: numeric GA4 property ID (not the G- measurement ID).
- `GOOGLE_SEARCH_CONSOLE_SITE_URL`: the exact verified Search Console property, for example `https://veltora-global.vercel.app/`.

The service account JSON is a secret. Never commit it to GitHub, put it in public site settings, or paste it into a public chat.

## Google permissions

1. In Google Analytics Admin, add the service-account email as **Viewer** on the Veltora GA4 property.
2. In Search Console, add the same service-account email as a **Restricted user** or other read-only role to the exact verified URL-prefix or domain property.
3. Confirm the GA4 numeric property ID and the exact Search Console property URL.

The service account requests only these OAuth scopes:

- `https://www.googleapis.com/auth/analytics.readonly`
- `https://www.googleapis.com/auth/webmasters.readonly`

## What the agent reports

- GA4: sessions, users, engaged sessions and conversions, broken down by default channel group and landing page for the last seven completed days.
- Search Console: queries, pages, countries, clicks, impressions, CTR and average position for the last seven completed days, with a three-day freshness buffer.
- Affiliate tracking: outbound clicks and CJ commission ledger remain separate measures.

## Safe failure behavior

If credentials, property IDs or access grants are missing, the Analytics Agent reports the missing configuration. If Google denies access, it reports the HTTP status without logging credentials. It does not infer visitor counts from affiliate clicks.
