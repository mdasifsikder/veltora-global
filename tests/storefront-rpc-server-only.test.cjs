'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const storefront = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const search = fs.readFileSync(path.join(root, 'app/api/smart-search/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261213150000_resecure_storefront_rpc_after_compatibility_restore.sql'), 'utf8');
const pageMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261215100000_add_verified_catalog_keyset_pagination.sql'), 'utf8');

test('public storefront routes invoke catalog RPCs only with the server-side service role client', () => {
  for (const source of [storefront, search]) {
    assert.match(source, /import \\{ adminDb \\} from ['"]\\.\\.\\/\\.\\.\\/\\.\\.\\/lib\\/server-admin['"]/);
    assert.match(source, /const db = adminDb\\(\\)/);
    assert.doesNotMatch(source, /from ['"]\\.\\.\\/\\.\\.\\/\\.\\.\\/lib\\/supabase['"]/);
  }
  assert.match(storefront, /db\\.rpc\\(['"]get_verified_storefront_products_page['"]/);
  assert.match(search, /db\\.rpc\\(['"]get_verified_storefront_products['"]/);
});

test('existing and paginated storefront RPCs remain invoker-only and service-role only', () => {
  assert.match(migration, /SECURITY INVOKER/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\\.get_verified_storefront_products\\(text, text, integer\\)[\\s\\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\\.get_verified_storefront_products\\(text, text, integer\\)[\\s\\S]*TO service_role/i);
  assert.match(pageMigration, /REVOKE ALL ON FUNCTION public\\.get_verified_storefront_products_page[\\s\\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(pageMigration, /GRANT EXECUTE ON FUNCTION public\\.get_verified_storefront_products_page[\\s\\S]*TO service_role/i);
});
