'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'app/page.js'), 'utf8');
const api = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214143000_global_catalog_pagination_inventory.sql'), 'utf8');

test('storefront catalog uses keyset cursors instead of downloading a thousand products per request', () => {
  assert.ok(api.includes("get_verified_storefront_products_page"));
  assert.ok(api.includes("p_limit: pageSize + 1"));
  assert.ok(api.includes("encodeCursor(products[products.length - 1], sort)"));
  assert.ok(api.includes("p_limit: 1000"), 'legacy preview compatibility remains bounded');
  assert.ok(page.includes("cursor:nextCursor"));
  assert.ok(page.includes("setProducts(current=>[...current,...rows])"));
});

test('catalog filters are applied by the server before paginating', () => {
  for (const item of ["p_query: query || null","p_category: category || null","p_partner_name: partner || null","p_sort: sort"]) {
    assert.ok(api.includes(item), 'missing server filter: '+item);
  }
  assert.ok(migration.includes("p.search_vector @@ websearch_to_tsquery('simple'"));
  assert.ok(migration.includes("coalesce(pc.name, public.normalize_catalog_category(p.category)) = public.normalize_catalog_category(p_category)"));
  assert.ok(migration.includes("p.partner_name = btrim(p_partner_name)"));
});

test('global country support is based on valid ISO alpha-2 codes, not a four-country allowlist', () => {
  assert.ok(api.includes("normalizeCountryCode(url.searchParams.get('country'))"));
  assert.ok(!api.includes("['BD','US','GB','JP']"));
  assert.ok(page.includes("const COUNTRY_CODES="));
  assert.ok(page.includes("MARKET_OPTIONS=COUNTRY_CODES.map"));
});

test('out-of-stock products are hidden and inventory freshness is time bounded', () => {
  assert.ok(migration.includes("inventory_status <> 'out_of_stock'"));
  assert.ok(migration.includes('CREATE TABLE IF NOT EXISTS public.product_categories'));
  assert.ok(migration.includes('category_id uuid'));
  assert.ok(migration.includes('products_sync_category_reference'));
  assert.ok(migration.includes('catalog_category_slug'));
  assert.ok(migration.includes('product_categories_parent_active_sort_idx'));
  assert.ok(migration.includes("inventory_expires_at > now()"));
  assert.ok(migration.includes("inventory_status IN ('unknown', 'in_stock', 'out_of_stock')"));
});

test('country and seller facets are returned from the verified catalog', () => {
  assert.ok(api.includes("get_verified_storefront_facets"));
  assert.ok(migration.includes("get_verified_storefront_facets"));
  assert.ok(page.includes("catalogCategories"));
  assert.ok(page.includes("catalogPartners"));
});
