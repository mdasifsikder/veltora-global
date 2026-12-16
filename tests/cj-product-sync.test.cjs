'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCjAvailability, parseCjServiceableAreas, buildCjMarketRows } = require('../lib/cj-product-sync.cjs');

test('CJ availability treats stock, deletion, expiry and unknown states conservatively', () => {
  assert.equal(normalizeCjAvailability('IN_STOCK'), 'available');
  assert.equal(normalizeCjAvailability('OUT_OF_STOCK'), 'unavailable');
  assert.equal(normalizeCjAvailability('PREORDER'), 'unknown');
  assert.equal(normalizeCjAvailability('IN_STOCK', true), 'unavailable');
  assert.equal(normalizeCjAvailability('IN_STOCK', false, '2020-01-01T00:00:00Z', Date.parse('2021-01-01T00:00:00Z')), 'unavailable');
});

test('CJ serviceable countries are normalized, validated, unique and sorted', () => {
  assert.deepEqual(parseCjServiceableAreas(['us', 'GB', 'bad', 'US', 'bd']), ['BD', 'GB', 'US']);
  assert.deepEqual(parseCjServiceableAreas([], 'jp'), ['JP']);
  assert.deepEqual(parseCjServiceableAreas([], 'invalid'), []);
});

test('market rows require in-stock status, country, currency and HTTPS evidence', () => {
  const input = {
    productId: 'p-1',
    product: { availability: 'IN_STOCK', serviceableAreas: ['US', 'GB'], price: { currency: 'USD' } },
    merchantUrl: 'https://merchant.example/product',
    evidenceUrl: 'https://cj.example/feed-record',
    checkedAt: '2026-12-16T00:00:00.000Z',
    expiresAt: '2026-12-17T00:00:00.000Z'
  };
  const rows = buildCjMarketRows(input);
  assert.deepEqual(rows.map(row => row.country_code), ['GB', 'US']);
  assert.ok(rows.every(row => row.availability_status === 'available' && row.evidence_type === 'network_api'));
  assert.equal(buildCjMarketRows({ ...input, product: { ...input.product, availability: 'OUT_OF_STOCK' } }).length, 0);
  assert.equal(buildCjMarketRows({ ...input, evidenceUrl: 'http://unsafe.example' }).length, 0);
  assert.equal(buildCjMarketRows({ ...input, merchantUrl: 'javascript:alert(1)' }).length, 0);
});
