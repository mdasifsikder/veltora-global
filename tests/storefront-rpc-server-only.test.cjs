'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const storefront = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const search = fs.readFileSync(path.join(root, 'app/api/smart-search/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261213100851_resecure_storefront_rpc_server_only_20261213.sql'), 'utf8');
const catalogMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214160000_global_catalog_keyset_pagination.sql'), 'utf8');

test('public storefront routes invoke the catalog RPC only with the server-side service role client', () => {
  for (const source of [storefront, search]) {
    assert.match(source, /import \{ adminDb \} from ['"]\.\.\/\.\.\/\.\.\/lib\/server-admin['"]/);
    assert.match(source, /const db = adminDb\(\)/);
    assert.match(source, /db\.rpc\(['"]get_verified_storefront_products_page['"]/);
    assert.doesNotMatch(source, /from ['"]\.\.\/\.\.\/\.\.\/lib\/supabase['"]/);
  }
});

test('storefront RPC is invoker-only and executable only by the server service role', () => {
  assert.match(migration, /SECURITY INVOKER/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_verified_storefront_products\(text, text, integer\)[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_verified_storefront_products\(text, text, integer\)[\s\S]*TO service_role/i);
  assert.match(catalogMigration, /SECURITY INVOKER/i);
  assert.match(catalogMigration, /REVOKE ALL ON FUNCTION public\\.get_verified_storefront_products_page[\\s\\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(catalogMigration, /GRANT EXECUTE ON FUNCTION public\\.get_verified_storefront_products_page[\\s\\S]*TO service_role/i);
});
