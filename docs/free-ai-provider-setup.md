# Free AI provider fallback

Gemini is disabled by default to prevent unexpected API charges. The app only calls Gemini when `ALLOW_PAID_AI=true` and `GEMINI_API_KEY` is configured. Keep `ALLOW_PAID_AI=false` for free-only operation. Text-only CEO chat and storefront chat can use the following configured free-tier providers in order; each provider is enabled only when its own server-side credential is present.

| Provider | Required Netlify environment variables | Default model |
|---|---|---|
| Groq | `GROQ_API_KEY` | `openai/gpt-oss-120b` |
| OpenRouter free router | `OPENROUTER_API_KEY` | `openrouter/free` |
| Cloudflare Workers AI | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | `@cf/openai/gpt-oss-120b` |
| SambaNova Cloud | `SAMBANOVA_API_KEY` | `gpt-oss-120b` |

Optional model overrides: `GROQ_FREE_MODEL`, `OPENROUTER_FREE_MODEL`, `CLOUDFLARE_FREE_MODEL`, and `SAMBANOVA_FREE_MODEL`. Use only a model explicitly marked free in the provider's own dashboard/docs. Free quotas, availability, data policies, and model catalogs can change; the app does not guarantee unlimited or uninterrupted service.

## Setup

1. Create a free account and API key directly with any provider you choose.
2. Add only that provider's variables in Netlify → Site configuration → Environment variables (Production and Deploy Preview as needed). Keep all keys server-side; never put them in `NEXT_PUBLIC_*` variables or source control.
3. Redeploy after adding variables. No provider is called until its required variables exist.
4. To avoid unexpected charges, do not enable billing, add a payment method, buy credits, or select a paid model. OpenRouter is configured to request its free-model router only.

Gemini remains the only configured voice/audio transcription provider. If Gemini is unavailable, voice requests return a clear error rather than silently sending audio to an unverified provider. Text requests can use the configured free providers.

LongCat API is not included in the automatic free fallback: its official changelog says billing became available for LongCat-2.0 in June 2026, and its current API docs describe account API keys and rate limits, not a guaranteed ongoing free API quota. The open model weights can be self-hosted, but that requires substantial GPU resources.

## Safety and behavior

- No automatic signup, API-key creation, payment setup, or billing activation.
- No provider credentials are stored in the database or returned to the browser.
- Provider errors fall through to the next configured provider; no paid model is selected by this registry.
- Customer chat remains limited to storefront help. CEO chat retains its existing owner-session authentication and business-context prompt.
- Voice transcription stays review-first and Gemini-only.
