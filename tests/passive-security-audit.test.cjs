'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ALLOWED_ORIGINS, CHECK_PATHS, normalizeOrigin, assessHeaders, runPassiveSecurityAudit } = require('../lib/passive-security-audit.cjs');

function headers(values = {}) {
  const map = new Map(Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]));
  return { get(name) { return map.get(String(name).toLowerCase()) || null; } };
}

test('passive scanner accepts only the code-owned Veltora HTTPS origin', () => {
  assert.equal(normalizeOrigin(ALLOWED_ORIGINS[0]), 'https://veltora-global.vercel.app');
  for (const value of [
    'http://veltora-global.vercel.app',
    'https://example.com',
    'https://veltora-global.vercel.app.attacker.test',
    'https://user:pass@veltora-global.vercel.app',
    'https://veltora-global.vercel.app/?next=https://example.com'
  ]) assert.throws(() => normalizeOrigin(value));
});

test('security header assessment reports missing baseline headers without exposing values', () => {
  const findings = assessHeaders(headers({ 'strict-transport-security': 'max-age=31536000' }));
  assert.ok(findings.some((finding) => finding.id === 'missing_baseline_security_headers'));
  assert.ok(findings.some((finding) => finding.id === 'missing_frame_ancestors_or_x_frame_options'));
  assert.ok(!JSON.stringify(findings).includes('max-age'));
});

test('scanner requests only fixed public paths and never follows redirects', async () => {
  const requests = [];
  const result = await runPassiveSecurityAudit({
    fetchImpl: async (url, options) => {
      requests.push({ url: new URL(url), options });
      return {
        status: 200,
        headers: headers({
          'content-type': 'text/html',
          'strict-transport-security': 'max-age=31536000',
          'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
          'x-content-type-options': 'nosniff',
          'referrer-policy': 'strict-origin-when-cross-origin',
          'permissions-policy': 'camera=(), microphone=()'
        }),
        body: { cancel() {} }
      };
    }
  });
  assert.deepEqual(requests.map((item) => item.url.pathname), CHECK_PATHS);
  assert.equal(result.requestCount, CHECK_PATHS.length);
  assert.equal(result.mode, 'passive_read_only');
  assert.ok(requests.every((item) => item.options.method === 'GET' && item.options.redirect === 'manual'));
  assert.ok(requests.every((item) => item.url.origin === ALLOWED_ORIGINS[0]));
});

test('scanner records route failures but does not read response bodies', async () => {
  let bodyRead = false;
  const result = await runPassiveSecurityAudit({
    fetchImpl: async () => ({
      status: 503,
      headers: headers(),
      text: async () => { bodyRead = true; throw new Error('must not read body'); },
      body: { cancel() {} }
    })
  });
  assert.equal(bodyRead, false);
  assert.ok(result.findings.some((finding) => finding.id === 'server_error_on_public_route'));
});

test('scanner does not follow an off-site redirect', async () => {
  let count = 0;
  const result = await runPassiveSecurityAudit({
    fetchImpl: async (_url, options) => {
      count++;
      assert.equal(options.redirect, 'manual');
      return { status: 302, headers: headers({ location: 'https://example.com/' }), body: { cancel() {} } };
    }
  });
  assert.equal(count, CHECK_PATHS.length);
  assert.ok(result.findings.every((finding) => finding.id === 'unexpected_redirect'));
});
