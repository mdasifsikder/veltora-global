const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyReadOnlyBrowserTask, isPrivateAddress } = require('../lib/browser-agent-policy.cjs');

test('blocks browser navigation until DNS and redirect protections are implemented', () => {
  const result = classifyReadOnlyBrowserTask('Open and review https://example.com/products');
  assert.equal(result.isBrowserTask, true);
  assert.equal(result.allowed, false);
  assert.match(result.reason, /DNS resolution, redirect validation/);
});

test('does not route ordinary tasks without an explicit page URL', () => {
  assert.deepEqual(classifyReadOnlyBrowserTask('Research products for Veltora'), { isBrowserTask: false });
});

test('blocks external side effects even when a URL is supplied', () => {
  const result = classifyReadOnlyBrowserTask('Open https://example.com and submit the application');
  assert.equal(result.isBrowserTask, true);
  assert.equal(result.allowed, false);
});

test('blocks private and local network destinations', () => {
  for (const host of ['localhost', '127.0.0.1', '10.0.0.4', '192.168.1.2', '172.16.0.2', 'service.local']) {
    assert.equal(isPrivateAddress(host), true, host);
  }
  assert.equal(classifyReadOnlyBrowserTask('Visit https://127.0.0.1/admin').allowed, false);
});

test('blocks non-HTTPS and credential-bearing URLs', () => {
  assert.equal(classifyReadOnlyBrowserTask('Open http://example.com').allowed, false);
  assert.equal(classifyReadOnlyBrowserTask('Open https://user:pass@example.com').allowed, false);
});
