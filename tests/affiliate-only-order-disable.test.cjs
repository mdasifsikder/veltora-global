'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(
  path.join(__dirname, '..', 'app', 'api', 'order', 'route.js'),
  'utf8'
);

test('affiliate-only platform keeps Veltora merchant order endpoint permanently disabled', () => {
  assert.match(route, /export\s+async\s+function\s+POST\s*\(/);
  assert.match(route, /status\s*:\s*410/);
  assert.match(route, /Purchases, checkout and payments must be completed directly with the seller/);
  assert.doesNotMatch(route, /adminDb\s*\(|\.from\s*\(\s*['"]orders['"]\s*\)|createPaymentIntent|paymentProvider|checkout_session/i);
});
