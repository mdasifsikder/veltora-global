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

test('duplicate refresh accepts a fresh provider-issued tracking URL and timestamp but never publication state', () => {
  const refresh = refreshFieldsOf({
    title: 'Updated title',
    image_url: 'https://images.example/item.jpg',
    supplier_price: 12,
    affiliate_url: 'https://tracking.example/click',
    affiliate_link: 'https://tracking.example/click',
    link_verified_at: '2026-12-18T00:00:00.000Z',
    is_published: false,
    checkout_embed_enabled: false
  });
  assert.deepEqual(refresh, {
    title: 'Updated title',
    image_url: 'https://images.example/item.jpg',
    supplier_price: 12,
    affiliate_url: 'https://tracking.example/click',
    affiliate_link: 'https://tracking.example/click',
    link_verified_at: '2026-12-18T00:00:00.000Z'
  });
  assert.equal(Object.hasOwn(refresh, 'is_published'), false);
  assert.equal(Object.hasOwn(refresh, 'affiliate_url'), true);
  assert.equal(Object.hasOwn(refresh, 'link_verified_at'), true);
  assert.equal(Object.hasOwn(refresh, 'is_published'), false);
  assert.deepEqual(refreshFieldsOf({ affiliate_url: '', affiliate_link: '', link_verified_at: null }), {});
});

test('CJ feed refresh does not replace a longer reviewed description with a shorter snippet', () => {
  const existing = { description: 'Merge PDF files, remove or rearrange individual pages, rotate documents, add signatures and export pages as JPG with Abelssoft Easy PDF for Windows.' };
  const refresh = refreshFieldsOf({ description: 'Merge and edit PDF files.' }, existing);
  assert.equal(Object.hasOwn(refresh, 'description'), false);
});

test('CJ feed refresh can still replace a shorter description with a fuller provider description', () => {
  const refresh = refreshFieldsOf(
    { description: 'Merge PDF files and remove individual pages using the official Abelssoft Easy PDF application.' },
    { description: 'Merge PDFs.' }
  );
  assert.match(refresh.description, /remove individual pages/);
});

test('catalog identity rejects incomplete provider IDs', async () => {
  const { upsertAffiliateProductDraft } = require('../lib/catalog-upsert.cjs');
  await assert.rejects(() => upsertAffiliateProductDraft({}, {
    affiliate_network: 'CJ Affiliate',
    network_advertiser_id: '123',
    network_product_id: ''
  }), /required for safe catalog deduplication/);
});


test('a previously unseen provider product creates a new unpublished catalog draft', async () => {
  const { upsertAffiliateProductDraft } = require('../lib/catalog-upsert.cjs');
  let inserted = null;
  const lookup = {
    select() { return this; },
    eq() { return this; },
    async maybeSingle() { return { data: null, error: null }; }
  };
  const insert = {
    select() { return this; },
    async single() { return { data: { id: 'new-product-id' }, error: null }; }
  };
  const db = {
    from(table) {
      assert.equal(table, 'products');
      return {
        select() { return lookup; },
        insert(row) { inserted = row; return insert; }
      };
    }
  };
  const product = {
    affiliate_network: 'CJ Affiliate',
    network_advertiser_id: '123',
    network_product_id: 'new-456',
    title: 'Newly discovered product',
    category: 'Technology > Software',
    affiliate_url: 'https://tracking.example/click',
    affiliate_link: 'https://tracking.example/click',
    link_verified_at: '2026-12-20T00:00:00.000Z',
    is_published: false
  };
  const result = await upsertAffiliateProductDraft(db, product);
  assert.equal(result.inserted, true);
  assert.equal(result.id, 'new-product-id');
  assert.equal(inserted, product);
  assert.equal(inserted.is_published, false);
  assert.equal(inserted.category, 'Technology > Software');
});
