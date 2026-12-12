'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sources = [
  fs.readFileSync(path.join(root, 'app/api/chat/route.js'), 'utf8'),
  fs.readFileSync(path.join(root, 'app/api/admin/ceo-chat/route.js'), 'utf8'),
  fs.readFileSync(path.join(root, 'app/api/agent-run/route.js'), 'utf8')
];

test('Gemini calls are disabled unless the owner explicitly opts in to paid AI', () => {
  for (const source of sources) {
    assert.match(source, /process\.env\.ALLOW_PAID_AI === ['"]true['"] \? process\.env\.GEMINI_API_KEY : ['"]/);
  }
});

test('free-only CEO voice mode does not call Gemini or imply a paid key is required for text chat', () => {
  const ceo = sources[1];
  assert.match(ceo, /ফ্রি-only ব্যবহারে ভয়েস ট্রান্সক্রিপশন চালু নেই/);
  assert.match(ceo, /free AI provider বা local fallback/);
});

test('the local environment template defaults paid AI to disabled', () => {
  const env = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(env, /^ALLOW_PAID_AI=false$/m);
});
