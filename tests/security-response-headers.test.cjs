'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const config = fs.readFileSync(path.join(__dirname, '..', 'next.config.mjs'), 'utf8');

test('global response security headers cover all routes', () => {
  assert.match(config, /source:\s*'\/:path\*'/);
  assert.match(config, /X-Content-Type-Options[\s\S]*?nosniff/);
  assert.match(config, /Referrer-Policy[\s\S]*?strict-origin-when-cross-origin/);
  assert.match(config, /Permissions-Policy[\s\S]*?camera=\(\), microphone=\(\), geolocation=\(\)/);
  assert.match(config, /X-Frame-Options[\s\S]*?SAMEORIGIN/);
  assert.match(config, /Strict-Transport-Security[\s\S]*?max-age=31536000; includeSubDomains/);
});
