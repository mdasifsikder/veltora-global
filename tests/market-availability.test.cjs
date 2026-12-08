const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCountryCode, isHttpsUrl, isCurrentAvailableMarket } = require('../lib/market-availability.cjs');

const now = Date.parse('2026-12-08T12:00:00.000Z');
const valid = {
  country_code: 'US',
  availability_status: 'available',
  currency: 'USD',
  merchant_destination_url: 'https://merchant.example/item?aff=abc',
  evidence_url: 'https://merchant.example/shipping',
  evidence_type: 'merchant_page',
  verified_at: '2026-12-07T12:00:00.000Z',
  expires_at: '2026-12-30T00:00:00.000Z',
  checkout_embed_enabled: false
};

test('normalizes valid country codes and rejects malformed values', () => {
  assert.equal(normalizeCountryCode(' us '), 'US');
  assert.equal(normalizeCountryCode('USA'), null);
  assert.equal(normalizeCountryCode('1A'), null);
});

test('requires HTTPS destinations and evidence URLs', () => {
  assert.equal(isHttpsUrl('https://merchant.example'), true);
  assert.equal(isHttpsUrl('http://merchant.example'), false);
  assert.equal(isHttpsUrl('javascript:alert(1)'), false);
});

test('accepts only fresh, evidence-backed, country-specific available products', () => {
  assert.equal(isCurrentAvailableMarket(valid, now), true);
});

test('unknown or unavailable markets are never treated as available', () => {
  assert.equal(isCurrentAvailableMarket({ ...valid, availability_status: 'unknown' }, now), false);
  assert.equal(isCurrentAvailableMarket({ ...valid, availability_status: 'unavailable' }, now), false);
});

test('rejects expired or stale market evidence', () => {
  assert.equal(isCurrentAvailableMarket({ ...valid, expires_at: '2026-12-01T00:00:00.000Z' }, now), false);
  assert.equal(isCurrentAvailableMarket({ ...valid, verified_at: '2026-10-01T00:00:00.000Z' }, now), false);
});

test('rejects missing evidence, invalid currency and unsafe checkout embedding', () => {
  assert.equal(isCurrentAvailableMarket({ ...valid, evidence_url: '' }, now), false);
  assert.equal(isCurrentAvailableMarket({ ...valid, evidence_type: 'unknown' }, now), false);
  assert.equal(isCurrentAvailableMarket({ ...valid, currency: 'US' }, now), false);
  assert.equal(isCurrentAvailableMarket({ ...valid, checkout_embed_enabled: true, checkout_url: 'http://merchant.example' }, now), false);
});
