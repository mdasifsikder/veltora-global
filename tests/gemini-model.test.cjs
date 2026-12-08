'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_PRIMARY_MODEL,
  getGeminiModelCandidates,
  isModelUnavailableError,
  generateContentWithFallback
} = require('../lib/gemini-model.cjs');

test('Gemini model defaults to the currently recommended supported model', () => {
  assert.equal(DEFAULT_PRIMARY_MODEL, 'gemini-3.5-flash-lite');
  assert.deepEqual(getGeminiModelCandidates({}), ['gemini-3.5-flash-lite']);
});

test('Gemini model names are configurable and duplicate fallbacks are removed', () => {
  assert.deepEqual(getGeminiModelCandidates({
    GEMINI_MODEL: 'custom-primary',
    GEMINI_FALLBACK_MODEL: 'custom-fallback'
  }), ['custom-primary', 'custom-fallback']);
  assert.deepEqual(getGeminiModelCandidates({
    GEMINI_MODEL: 'same',
    GEMINI_FALLBACK_MODEL: 'same'
  }), ['same']);
});

test('only model-not-found and HTTP 404 errors qualify for fallback', () => {
  assert.equal(isModelUnavailableError({ status: 404, message: 'Not found' }), true);
  assert.equal(isModelUnavailableError(new Error('models/x is no longer available')), true);
  assert.equal(isModelUnavailableError({ status: 429, message: 'quota exceeded' }), false);
  assert.equal(isModelUnavailableError(new Error('network timeout')), false);
});

test('generation retries once on unavailable model and reports the selected model', async () => {
  const attempted = [];
  const client = {
    getGenerativeModel({ model }) {
      attempted.push(model);
      return {
        async generateContent() {
          if (model === 'primary') throw Object.assign(new Error('model not found'), { status: 404 });
          return { response: { text: () => 'ok' } };
        }
      };
    }
  };
  const outcome = await generateContentWithFallback(client, 'prompt', {}, {
    GEMINI_MODEL: 'primary',
    GEMINI_FALLBACK_MODEL: 'fallback'
  });
  assert.deepEqual(attempted, ['primary', 'fallback']);
  assert.equal(outcome.model, 'fallback');
  assert.equal(outcome.fallbackUsed, true);
});

test('quota and network errors are not retried against another model', async () => {
  let calls = 0;
  const client = {
    getGenerativeModel() {
      return { async generateContent() { calls += 1; throw Object.assign(new Error('quota exceeded'), { status: 429 }); } };
    }
  };
  await assert.rejects(
    generateContentWithFallback(client, 'prompt', {}, { GEMINI_MODEL: 'primary', GEMINI_FALLBACK_MODEL: 'fallback' }),
    /quota exceeded/
  );
  assert.equal(calls, 1);
});

test('application endpoints do not hardcode the retired Gemini 2.5 Flash model', () => {
  const fs = require('node:fs');
  const paths = [
    '../app/api/chat/route.js',
    '../app/api/admin/ceo-chat/route.js',
    '../app/api/agent-run/route.js'
  ];
  for (const path of paths) {
    const source = fs.readFileSync(require('node:path').join(__dirname, path), 'utf8');
    assert.doesNotMatch(source, /gemini-2\.5-flash/);
    assert.match(source, /generateContentWithFallback/);
  }
});
