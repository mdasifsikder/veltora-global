# Gemini model routing

All server-side Gemini calls use `lib/gemini-model.cjs`.

- Default primary model: `gemini-3.5-flash-lite`.
- Optional Vercel environment variable `GEMINI_MODEL`: override the primary model after verifying it is enabled for the project.
- Optional `GEMINI_FALLBACK_MODEL`: one fallback model, used only when the primary model returns a model-not-found/unavailable error (HTTP 404).
- Fallback is deliberately not attempted for quota/rate-limit (429), authentication, network, safety, or other errors, to avoid duplicate spend and concealment of real failures.
- If no fallback is configured, existing endpoint-specific safe fallback behavior remains in effect.

Configure variables in Vercel Project Settings → Environment Variables. Never put API keys or secret values in source control. The API key remains server-side as `GEMINI_API_KEY`.

The test suite verifies candidate selection, fallback classification, fallback behavior, and that the known retired model ID is not hardcoded in the chat, CEO, or agent-worker endpoints.
