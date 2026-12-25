'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const storefront = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const search = fs.readFileSync(path.join(root, 'app/api/smart-search/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261213100851_resecure_storefront_rpc_server_only_20261213.sql'), 'utf8');
const pageMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214150230_add_verified_catalog_keyset_pagination.sql'), 'utf8');
const feedPriceMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261220092129_storefront_cj_feed_price.sql'), 'utf8');

test('public storefront routes invoke the catalog RPC only with the server-side service role client', () => {
  for (const source of [storefront, search]) {
    assert.match(source, /import \{ adminDb \} from ['"]\.\.\/\.\.\/\.\.\/lib\/server-admin['"]/);
    assert.match(source, /const db = adminDb\(\)/);
    assert.doesNotMatch(source, /from ['"]\.\.\/\.\.\/\.\.\/lib\/supabase['"]/);
  }
  assert.match(storefront, /db\.rpc\(['"]get_verified_storefront_products_page_v2['"]/);
  assert.match(search, /db\.rpc\(['"]get_verified_storefront_products['"]/);
});

test('storefront RPCs are invoker-only and executable only by the server service role', () => {
  assert.match(migration, /SECURITY INVOKER/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products\(text, text, integer\)[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_products\(text, text, integer\)[\s\S]*TO service_role/i);
  assert.match(pageMigration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products_page[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(pageMigration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_products_page[\s\S]*TO service_role/i);
  assert.match(feedPriceMigration, /SECURITY INVOKER/i);
  assert.match(feedPriceMigration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products_page_v2[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(feedPriceMigration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_products_page_v2[\s\S]*TO service_role/i);
});

const discoveryRoute = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const discoveryPage = fs.readFileSync(path.join(root, 'components/StorefrontClient.js'), 'utf8');
const serverPage = fs.readFileSync(path.join(root, 'app/page.js'), 'utf8');
const discoveryMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261220193555_global_catalog_discovery_fallback.sql'), 'utf8');

test('home page server-renders verified catalog data using a server-only database client', () => {
  assert.match(serverPage, /import \{ adminDb \} from ['"]\.\.\/lib\/server-admin['"]/);
  assert.match(serverPage, /get_verified_storefront_products_page_v2/);
  assert.match(serverPage, /get_public_catalog_discovery_page_v1/);
  assert.match(serverPage, /x-vercel-ip-country/);
});

test('global discovery fallback never exposes a purchase action without country evidence', () => {
  assert.match(discoveryRoute, /get_public_catalog_discovery_page_v1/);
  assert.match(discoveryRoute, /discovery_only: true/);
  assert.match(discoveryRoute, /affiliate_url: null/);
  assert.match(discoveryRoute, /checkout_url: null/);
  assert.match(discoveryPage, /p\.discovery_only===true/);
  assert.match(discoveryPage, /Country availability varies/);
  assert.match(discoveryMigration, /has_approved_advertiser_program/);
  assert.match(discoveryMigration, /p\.is_published = true/);
  assert.match(discoveryMigration, /REVOKE ALL ON FUNCTION public\.get_public_catalog_discovery_page_v1[\s\S]*FROM PUBLIC,anon,authenticated/i);
  assert.match(discoveryMigration, /GRANT EXECUTE ON FUNCTION public\.get_public_catalog_discovery_page_v1[\s\S]*TO service_role/i);
  assert.doesNotMatch(discoveryMigration.match(/RETURNS TABLE\(([^)]*)\)/i)?.[1] || '', /affiliate_url|checkout_url/i);
});
