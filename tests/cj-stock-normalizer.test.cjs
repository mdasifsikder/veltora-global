'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCjStockStatus, normalizeCjMarketCodes, isCjProductDeleted } = require('../lib/cj-stock-normalizer.cjs');

test('maps only documented CJ availability states', () => {
  assert.equal(normalizeCjStockStatus('IN_STOCK'), 'in_stock');
  assert.equal(normalizeCjStockStatus('OUT_OF_STOCK'), 'out_of_stock');
  assert.equal(normalizeCjStockStatus('PREORDER'), 'preorder');
  assert.equal(normalizeCjStockStatus('BACKORDER'), 'backorder');
  assert.equal(normalizeCjStockStatus('unknown'), null);
  assert.equal(normalizeCjStockStatus(''), null);
});

test('normalizes and de-duplicates CJ serviceable countries and target country', () => {
  assert.deepEqual(normalizeCjMarketCodes({ serviceableAreas: 'US, CA|GB invalid 123', targetCountry: 'us' }), ['US', 'CA', 'GB']);
  assert.deepEqual(normalizeCjMarketCodes({ serviceableAreas: ['JP', 'BD', 'JP'], targetCountry: 'AU' }), ['JP', 'BD', 'AU']);
  assert.deepEqual(normalizeCjMarketCodes({ serviceableAreas: null, targetCountry: 'USA' }), []);
});

test('recognizes explicit provider deletion only', () => {
  assert.equal(isCjProductDeleted({ isDeleted: true }), true);
  assert.equal(isCjProductDeleted({ isDeleted: 'true' }), true);
  assert.equal(isCjProductDeleted({ isDeleted: false }), false);
  assert.equal(isCjProductDeleted({}), false);
});
