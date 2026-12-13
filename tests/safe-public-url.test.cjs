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
