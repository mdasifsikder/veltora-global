'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { identityOf, refreshFieldsOf } = require('../lib/catalog-upsert.cjs');

test('catalog identity is scoped to network, advertiser and product', () => {
  assert.deepEqual(identityOf({
    affiliate_network: 'CJ Affiliate',
    network_advertiser_id: '123',
    network_product_id: '456',
    title: 'Example'
  }), {
    affiliate_network: 'CJ Affiliate',
    network_advertiser_id: '123',
    network_product_id: '456'
  });
});

test('duplicate refresh excludes publication and tracking verification state', () => {
  const refresh = refreshFieldsOf({
    title: 'Updated title',
    image_url: 'https://images.example/item.jpg',
    supplier_price: 12,
    affiliate_url: 'https://tracking.example/click',
    is_published: false,
    link_verified_at: null,
    checkout_embed_enabled: false
  });
  assert.deepEqual(refresh, {
    title: 'Updated title',
    image_url: 'https://images.example/item.jpg',
    supplier_price: 12
  });
  assert.equal(Object.hasOwn(refresh, 'is_published'), false);
  assert.equal(Object.hasOwn(refresh, 'affiliate_url'), false);
  assert.equal(Object.hasOwn(refresh, 'link_verified_at'), false);
});

test('catalog identity rejects incomplete provider IDs', async () => {
  const { upsertAffiliateProductDraft } = require('../lib/catalog-upsert.cjs');
  await assert.rejects(() => upsertAffiliateProductDraft({}, {
    affiliate_network: 'CJ Affiliate',
    network_advertiser_id: '123',
    network_product_id: ''
  }), /required for safe catalog deduplication/);
});
