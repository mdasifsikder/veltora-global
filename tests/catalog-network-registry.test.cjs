'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PROVIDER_CATALOG, planProviderRuns, normalizeProviderProduct, safeProviderError } = require('../lib/catalog-network-registry.cjs');

test('registry covers the networks already present in Veltora', () => {
  for (const key of ['cj','impact','awin','amazon_associates','ebay_partner_network','rakuten_advertising']) {
    assert.ok(PROVIDER_CATALOG[key], key + ' must be represented in the shared registry');
  }
});

test('only approved, enabled and credential-connected networks are eligible', () => {
  const rows = planProviderRuns([
    { id:'1', network_key:'cj', display_name:'CJ', status:'approved', enabled:true },
    { id:'2', network_key:'impact', display_name:'Impact', status:'approved', enabled:true },
    { id:'3', network_key:'awin', display_name:'Awin', status:'applied', enabled:true }
  ], [
    { network_account_id:'1', connection_status:'connected' },
    { network_account_id:'2', connection_status:'connected' },
    { network_account_id:'3', connection_status:'connected' }
  ]);
  assert.equal(rows[0].status, 'ready');
  assert.equal(rows[1].status, 'adapter_pending');
  assert.equal(rows[2].status, 'publisher_not_approved');
});

test('product normalizer rejects missing official tracking and merchant URLs', () => {
  const result = normalizeProviderProduct({ externalId:'p1', programExternalId:'brand1', title:'Example', trackingUrl:'http://bad.test' }, 'cj');
  assert.equal(result.valid, false);
  assert.ok(result.missing.includes('trackingUrl'));
  assert.equal(result.product.trackingUrl, '');
});

test('product normalizer keeps validated market and stock facts only', () => {
  const result = normalizeProviderProduct({
    externalId:'p1', programExternalId:'brand1', title:'Example',
    trackingUrl:'https://network.test/click', merchantUrl:'https://merchant.test/p',
    imageUrl:'https://img.test/p.jpg', price:'12.5', currency:'usd',
    countryCodes:['US','BD','bad','US'], stockStatus:'out_of_stock'
  }, 'CJ');
  assert.equal(result.valid, true);
  assert.deepEqual(result.product.countryCodes, ['US','BD']);
  assert.equal(result.product.currency, 'USD');
  assert.equal(result.product.stockStatus, 'out_of_stock');
});

test('safe provider errors never expose messages or credentials', () => {
  const result = safeProviderError(Object.assign(new Error('Bearer secret-token'), { code:'429' }));
  assert.deepEqual(result, { name:'Error', code:'429' });
});
