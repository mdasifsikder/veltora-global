'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isAcceptableHttpsUrl } = require('../lib/safe-public-url.cjs');

test('accepts ordinary HTTPS merchant and affiliate tracking URLs', () => {
  assert.equal(isAcceptableHttpsUrl('https://www.merchant.com/product?id=123'), true);
  assert.equal(isAcceptableHttpsUrl('https://click.network.example/path?subid=abc'), true);
  assert.equal(isAcceptableHttpsUrl('https://merchant.com:443/product'), true);
});

test('rejects non-HTTPS, malformed and credential-bearing URLs', () => {
  assert.equal(isAcceptableHttpsUrl('http://merchant.com/product'), false);
  assert.equal(isAcceptableHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isAcceptableHttpsUrl('https://user:pass@merchant.com/'), false);
  assert.equal(isAcceptableHttpsUrl('https://merchant.com:8443/'), false);
  assert.equal(isAcceptableHttpsUrl('not a URL'), false);
});

test('rejects localhost, internal hostnames and literal IP destinations', () => {
  for (const url of [
    'https://localhost/',
    'https://admin.localhost/',
    'https://metadata.internal/',
    'https://router.lan/',
    'https://127.0.0.1/',
    'https://10.0.0.5/',
    'https://[::1]/',
    'https://[fd00::1]/'
  ]) assert.equal(isAcceptableHttpsUrl(url), false, url);
});

test('rejects empty and excessively long values', () => {
  assert.equal(isAcceptableHttpsUrl(''), false);
  assert.equal(isAcceptableHttpsUrl(' '.repeat(5)), false);
  assert.equal(isAcceptableHttpsUrl('https://merchant.com/' + 'a'.repeat(4100)), false);
});

const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('admin product and market records use the shared URL validator', () => {
  const source = read('app/api/admin/route.js');
  assert.match(source, /isAcceptableHttpsUrl\(affiliateUrl\)/);
  assert.match(source, /isAcceptableHttpsUrl\(destination\)/);
  assert.match(source, /isAcceptableHttpsUrl\(evidenceUrl\)/);
  assert.match(source, /isAcceptableHttpsUrl\(checkoutUrl\)/);
});

test('manual and scheduled CJ imports validate tracking and merchant URLs', () => {
  const manual = read('app/api/admin/networks/cj/import/route.js');
  const scheduled = read('app/api/agent-run/route.js');
  assert.match(manual, /isAcceptableHttpsUrl\(clickUrl\)/);
  assert.match(manual, /isAcceptableHttpsUrl\(decoded\)/);
  assert.match(scheduled, /isAcceptableHttpsUrl\(clickUrl\)/);
  assert.match(scheduled, /isAcceptableHttpsUrl\(decoded\)/);
  assert.match(manual, /isAcceptableHttpsUrl\(imageCandidate\)/);
  assert.match(scheduled, /isAcceptableHttpsUrl\(imageCandidate\)/);
});

test('affiliate click redirects revalidate stored tracking and merchant URLs', () => {
  const source = read('app/go/[id]/route.js');
  assert.match(source, /isAcceptableHttpsUrl\(trackingUrl\)/);
  assert.match(source, /isAcceptableHttpsUrl\(market\.merchant_destination_url/);
});
