const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const api = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214150230_add_verified_catalog_keyset_pagination.sql'), 'utf8');
const page = fs.readFileSync(path.join(root, 'components/StorefrontClient.js'), 'utf8');

test('storefront API uses bounded keyset pages instead of a 1000-product response', () => {
  assert.match(api, /DEFAULT_PAGE_SIZE = 48/);
  assert.match(api, /MAX_PAGE_SIZE = 100/);
  assert.match(api, /p_before_created_at: beforeCreatedAt/);
  assert.match(api, /p_before_id: beforeId/);
  assert.match(api, /p_limit: limit \+ 1/);
  assert.match(api, /next_cursor: nextCursor/);
  assert.doesNotMatch(api, /p_limit:\s*1000/);
});

test('catalog pagination SQL is deterministic and keeps verified market gates', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.get_verified_storefront_products_page/);
  assert.match(migration, /m\.country_code = upper\(btrim\(p_country_code\)\)/);
  assert.match(migration, /p\.is_published = true/);
  assert.match(migration, /m\.availability_status = 'available'/);
  assert.match(migration, /m\.verified_at >= now\(\) - interval '30 days'/);
  assert.match(migration, /ORDER BY coalesce\(p\.created_at, 'epoch'::timestamptz\) DESC, p\.id DESC/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_products_page[\s\S]*TO service_role/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products_page[\s\S]*FROM PUBLIC, anon, authenticated/);
});

test('storefront fetches additional catalog pages and continues to search server-side', () => {
  assert.match(page, /async function loadMoreProducts\(\)/);
  assert.match(page, /before_created_at/);
  assert.match(page, /before_id/);
  assert.match(page, /setProducts\(current=>\{/);
  assert.match(page, /payload\.has_more===true/);
  assert.match(page, /if\(!marketResolved\|\|loading\|\|!marketCountry\|\|term\.length<2\)/);
});
