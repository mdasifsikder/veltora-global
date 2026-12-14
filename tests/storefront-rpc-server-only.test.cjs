'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const storefront = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const search = fs.readFileSync(path.join(root, 'app/api/smart-search/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261213150000_resecure_storefront_rpc_after_compatibility_restore.sql'), 'utf8');
const pageMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214150230_add_verified_catalog_keyset_pagination.sql'), 'utf8');

test('public storefront routes invoke catalog RPCs only with the server-side service role client', () => {
  for (const source of [storefront, search]) {
    assert.ok(source.includes("import { adminDb } from '../../../lib/server-admin';"));
    assert.ok(source.includes('const db = adminDb();'));
    assert.ok(!source.includes("from '../../../lib/supabase'"));
  }
  assert.ok(storefront.includes("db.rpc('get_verified_storefront_products_page'"));
  assert.ok(search.includes("db.rpc('get_verified_storefront_products_page'"));
});

test('existing and paginated storefront RPCs remain invoker-only and service-role only', () => {
  assert.ok(migration.includes('SECURITY INVOKER'));
  assert.ok(migration.includes('FROM PUBLIC, anon, authenticated'));
  assert.ok(migration.includes('TO service_role'));
  assert.ok(pageMigration.includes('REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page'));
  assert.ok(pageMigration.includes('FROM PUBLIC, anon, authenticated'));
  assert.ok(pageMigration.includes('GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page'));
  assert.ok(pageMigration.includes('TO service_role'));
});
