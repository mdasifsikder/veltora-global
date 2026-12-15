'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214225000_catalog_keyset_paging_and_stock_gate.sql'), 'utf8');
const route = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');

test('large catalog RPC uses stable keyset pagination rather than a growing offset', () => {
  assert.match(migration, /get_verified_storefront_products_page/);
  assert.match(migration, /p_after_created_at timestamptz/);
  assert.match(migration, /p_after_id uuid/);
  assert.match(migration, /\(p\.created_at, p\.id\) < \(p_after_created_at, p_after_id\)/);
  assert.match(migration, /ORDER BY p\.created_at DESC, p\.id DESC/);
  assert.match(migration, /products_published_created_id_idx/);
  assert.match(migration, /get_verified_storefront_categories/);
  assert.match(migration, /products_category_path_idx/);
  assert.match(migration, /products_category_segments_gin_idx/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_categories\(text\) TO service_role/);
  assert.match(route, /get_verified_storefront_categories/);
  assert.match(route, /p_category: requestedCategory \|\| null/);
  assert.match(migration, /regexp_split_to_array\(coalesce\(p\.category, ''\)/);
  assert.match(route, /get_verified_storefront_products_page/);
  assert.match(route, /next_cursor/);
  assert.match(route, /typeof createdAtValue !== 'string'/);
  assert.match(route, /created_at: createdAtValue/);
  assert.match(route, /String\(value\)\.length > 512/);
  assert.doesNotMatch(route, /createdAt\.toISOString\(\)/);
});

test('provider-confirmed out-of-stock products are excluded from every public catalog query', () => {
  const count = (migration.match(/coalesce\(m\.stock_status, 'unknown'\) <> 'out_of_stock'/g) || []).length;
  assert.equal(count, 3, 'the product list, paged list and category facets must all exclude out-of-stock products');
  assert.match(migration, /coalesce\\(m\\.stock_status, 'unknown'\\) <> 'out_of_stock'/);\n  assert.match(migration, /m\\.stock_expires_at IS NOT NULL AND m\\.stock_expires_at > now\\(\\)/);
  assert.match(migration, /FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /TO service_role/);
  assert.equal((migration.match(/SECURITY INVOKER/g) || []).length, 3);
  assert.doesNotMatch(migration, /SECURITY DEFINER/i);
  assert.doesNotMatch(migration, /TO anon, authenticated, service_role/);
});
