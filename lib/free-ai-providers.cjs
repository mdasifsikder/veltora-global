'use strict';

// Optional zero-cost inference fallbacks. A provider is enabled only when its
// own server-side credential is configured. No paid model IDs are selected.
function getFreeProviderConfigs(env = process.env) {
  const providers = [];
  if (env.GROQ_API_KEY) providers.push({
    id: 'groq', key: env.GROQ_API_KEY,
    baseUrl: 'https://api.groq.com/openai/v1',
    model: env.GROQ_FREE_MODEL || 'openai/gpt-oss-120b'
  });
  if (env.OPENROUTER_API_KEY) providers.push({
    id: 'openrouter', key: env.OPENROUTER_API_KEY,
    baseUrl: 'https://openrouter.ai/api/v1',
    model: env.OPENROUTER_FREE_MODEL || 'openrouter/free'
  });
  if (env.CLOUDFLARE_API_TOKEN && env.CLOUDFLARE_ACCOUNT_ID) providers.push({
    id: 'cloudflare-workers-ai', key: env.CLOUDFLARE_API_TOKEN,
    baseUrl: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/ai/v1`,
    model: env.CLOUDFLARE_FREE_MODEL || '@cf/openai/gpt-oss-120b'
  });
  if (env.SAMBANOVA_API_KEY) providers.push({
    id: 'sambanova', key: env.SAMBANOVA_API_KEY,
    baseUrl: 'https://api.sambanova.ai/v1',
    model: env.SAMBANOVA_FREE_MODEL || 'gpt-oss-120b'
  });
  // NVIDIA model availability and free quotas vary by account; require an
  // explicit model selection rather than silently selecting a potentially paid model.
  if (env.NVIDIA_API_KEY && env.NVIDIA_FREE_MODEL) providers.push({
    id: 'nvidia-nim', key: env.NVIDIA_API_KEY,
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: env.NVIDIA_FREE_MODEL
  });
  return providers;
}

async function generateTextWithFreeFallback(messages, options = {}, env = process.env, fetchImpl = globalThis.fetch) {
  const providers = getFreeProviderConfigs(env);
  if (!providers.length) return null;
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is unavailable in this runtime.');

  let lastError;
  for (const provider of providers) {
    try {
      const response = await fetchImpl(`${provider.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${provider.key}`,
          'Content-Type': 'application/json',
          ...(provider.id === 'openrouter' ? { 'HTTP-Referer': 'https://veltora-global.vercel.app', 'X-Title': 'Veltora Global' } : {})
        },
        body: JSON.stringify({
          model: provider.model,
          messages,
          max_tokens: Math.min(Math.max(Number(options.maxTokens || 420), 1), 1200),
          temperature: Number.isFinite(options.temperature) ? options.temperature : 0.2,
          stream: false
        }),
        signal: AbortSignal.timeout(Math.min(Math.max(Number(options.timeoutMs || 15000), 1000), 25000))
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(`${provider.id} returned HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      const content = payload?.choices?.[0]?.message?.content;
      const text = typeof content === 'string' ? content.trim()
        : Array.isArray(content) ? content.map(part => typeof part?.text === 'string' ? part.text : '').join('').trim()
        : '';
      if (!text) throw new Error(`${provider.id} returned an empty response.`);
      return { text, provider: provider.id, model: provider.model };
    } catch (error) {
      lastError = error;
      // Continue to the next explicitly configured provider. Never retry a
      // provider with a paid model or silently enable billing.
    }
  }
  if (lastError) throw lastError;
  return null;
}

module.exports = { getFreeProviderConfigs, generateTextWithFreeFallback };
