'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('CJ service-area evidence is not described as guaranteed stock or delivery', () => {
  const productPage = read('app/product/[id]/page.js');
  const storefront = read('components/StorefrontClient.js');

  assert.match(productPage, /Seller-feed country eligibility confirmed for/);
  assert.match(productPage, /\}\{" "\}\{countryName\(marketCode\)\}/);
  assert.match(productPage, /product\.market\.delivery_note/);
  assert.match(storefront, /Seller-feed country eligibility confirmed · check stock and delivery with seller\./);
  assert.doesNotMatch(productPage, /Availability evidence verified for/);
});
