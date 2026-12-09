'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { getFreeProviderConfigs, generateTextWithFreeFallback } = require('../lib/free-ai-providers.cjs');

test('only providers with complete credentials are enabled', () => {
  const providers = getFreeProviderConfigs({
    GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o',
    CLOUDFLARE_API_TOKEN: 'c', CLOUDFLARE_ACCOUNT_ID: 'account',
    SAMBANOVA_API_KEY: 's', NVIDIA_API_KEY: 'n'
  });
  assert.deepEqual(providers.map(p => p.id), ['groq', 'openrouter', 'cloudflare-workers-ai', 'sambanova']);
  assert.equal(providers[0].model, 'openai/gpt-oss-120b');
  assert.equal(providers[1].model, 'openrouter/free');
  assert.equal(providers[2].model, '@cf/openai/gpt-oss-120b');
  assert.equal(providers[3].model, 'gpt-oss-120b');
});

test('NVIDIA is opt-in only with an explicitly configured model', () => {
  assert.equal(getFreeProviderConfigs({ NVIDIA_API_KEY: 'key' }).length, 0);
  assert.equal(getFreeProviderConfigs({ NVIDIA_API_KEY: 'key', NVIDIA_FREE_MODEL: 'chosen-model' })[0].id, 'nvidia-nim');
});

test('no configured providers means no external request', async () => {
  let calls = 0;
  const result = await generateTextWithFreeFallback([{ role: 'user', content: 'hello' }], {}, {}, async () => { calls++; });
  assert.equal(result, null);
  assert.equal(calls, 0);
});

test('uses the first configured provider and returns provider metadata', async () => {
  const calls = [];
  const result = await generateTextWithFreeFallback([{ role: 'user', content: 'hello' }], {}, {
    GROQ_API_KEY: 'secret'
  }, async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Hello from free model' } }] }) };
  });
  assert.equal(result.text, 'Hello from free model');
  assert.equal(result.provider, 'groq');
  assert.match(calls[0].url, /api\.groq\.com/);
  assert.equal(JSON.parse(calls[0].init.body).model, 'openai/gpt-oss-120b');
});

test('falls through to the next configured provider after quota or availability errors', async () => {
  const attempted = [];
  const result = await generateTextWithFreeFallback([{ role: 'user', content: 'hello' }], {}, {
    GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o'
  }, async url => {
    attempted.push(url);
    if (url.includes('groq')) return { ok: false, status: 429, json: async () => ({}) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'backup' } }] }) };
  });
  assert.equal(result.provider, 'openrouter');
  assert.equal(result.text, 'backup');
  assert.equal(attempted.length, 2);
});
