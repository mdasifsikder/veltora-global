'use strict';

const DEFAULT_PRIMARY_MODEL = 'gemini-3.5-flash-lite';

function getGeminiModelCandidates(env = process.env) {
  const primary = String(env.GEMINI_MODEL || DEFAULT_PRIMARY_MODEL).trim();
  const fallback = String(env.GEMINI_FALLBACK_MODEL || '').trim();
  if (!primary) throw new Error('GEMINI_MODEL must not be empty.');
  return [...new Set([primary, fallback].filter(Boolean))];
}

function isModelUnavailableError(error) {
  const status = Number(error?.status || error?.statusCode || error?.response?.status || 0);
  const message = String(error?.message || error || '');
  return status === 404 || /model.{0,50}(not found|unavailable|no longer available)|not found.{0,50}model/i.test(message);
}

async function generateContentWithFallback(client, prompt, generationConfig = {}, env = process.env) {
  const candidates = getGeminiModelCandidates(env);
  let lastError;
  for (let index = 0; index < candidates.length; index += 1) {
    const modelName = candidates[index];
    try {
      const model = client.getGenerativeModel({ model: modelName, generationConfig });
      const result = await model.generateContent(prompt);
      return { result, model: modelName, fallbackUsed: index > 0 };
    } catch (error) {
      lastError = error;
      // Only a retired/missing model triggers fallback. Quota, auth, network,
      // and safety errors must remain visible and must not multiply requests.
      if (!isModelUnavailableError(error) || index === candidates.length - 1) throw error;
    }
  }
  throw lastError || new Error('Gemini generation failed.');
}

module.exports = {
  DEFAULT_PRIMARY_MODEL,
  getGeminiModelCandidates,
  isModelUnavailableError,
  generateContentWithFallback
};
