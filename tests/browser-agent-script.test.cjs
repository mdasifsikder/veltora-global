const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

test('owner-run browser worker script has valid JavaScript syntax', () => {
  const script = path.join(__dirname, '..', 'scripts', 'veltora-browser-agent.mjs');
  assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', script], { stdio: 'pipe' }));
});
