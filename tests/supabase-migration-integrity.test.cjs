'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migrationsDir = path.join(root, 'supabase', 'migrations');
const archiveDir = path.join(root, 'supabase', 'migrations_archive');
const files = fs.readdirSync(migrationsDir).filter(name => name.endsWith('.sql')).sort();
const versions = files.map(name => name.split('_')[0]);
const productionAppliedVersions = [
  '20261204161747','20261204161753','20261204161756','20261204183740',
  '20261204200417','20261204201633','20261204204714','20261204204718',
  '20261205174745','20261206045504','20261206104610','20261208060945',
  '20261208063648','20261208063932','20261208070107','20261208070937',
  '20261208073617','20261208073635','20261208090030','20261208132142',
  '20261208132431','20261208132653','20261210071933','20261212134512',
  '20261212135616','20261213100851'
];

test('active migration filenames exactly represent Production history plus reviewed pending migrations', () => {
  const expected = [
    ...productionAppliedVersions,
    '20261214100000', // pending Consumer Psychology Agent seed
    '20261214120000', // pending affiliate-only product mode constraint
    '20261214143000'  // pending paginated global catalog and inventory status
  ].sort();
  assert.deepEqual(versions, expected);
  assert.equal(new Set(versions).size, versions.length, 'migration timestamp versions must be unique');
  assert.ok(versions.every(version => /^\d{14}$/.test(version)), 'every migration must use a 14-digit timestamp');
});

test('all three recovered remote storefront RPC migrations preserve their exact rollout sequence', () => {
  const restrict = fs.readFileSync(path.join(migrationsDir, '20261212134512_restrict_storefront_rpc_to_service_role.sql'), 'utf8');
  const compatibility = fs.readFileSync(path.join(migrationsDir, '20261212135616_restore_public_verified_storefront_rpc_compatibility.sql'), 'utf8');
  const resecure = fs.readFileSync(path.join(migrationsDir, '20261213100851_resecure_storefront_rpc_server_only_20261213.sql'), 'utf8');
  assert.match(restrict, /SECURITY INVOKER/i);
  assert.match(restrict, /GRANT EXECUTE[\s\S]*TO service_role/i);
  assert.match(compatibility, /SECURITY DEFINER/i);
  assert.match(compatibility, /GRANT EXECUTE[\s\S]*TO anon/i);
  assert.match(resecure, /SECURITY INVOKER/i);
  assert.match(resecure, /REVOKE ALL[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(resecure, /GRANT EXECUTE[\s\S]*TO service_role/i);
});

test('unapplied repository reconstruction baseline is archived, not an active Production migration', () => {
  const baselinePath = path.join(archiveDir, '20261204161746_initial_schema_baseline.sql');
  const baseline = fs.readFileSync(baselinePath, 'utf8');
  assert.ok(!files.some(name => name.startsWith('20261204161746_')));
  for (const required of [
    'CREATE TABLE IF NOT EXISTS public.products',
    'CREATE TABLE IF NOT EXISTS public.orders',
    'CREATE TABLE IF NOT EXISTS public.customers_leads',
    'CREATE TABLE IF NOT EXISTS public.agent_logs',
    'CREATE TABLE IF NOT EXISTS public.site_settings',
    'CREATE TABLE IF NOT EXISTS public.agent_settings',
    'GENERATED ALWAYS AS',
    'ON CONFLICT (id) DO NOTHING',
    'ON CONFLICT (key) DO NOTHING'
  ]) assert.ok(baseline.includes(required), 'missing baseline element: ' + required);
  assert.match(baseline, /mode text NOT NULL DEFAULT 'affiliate'/i);
});

test('legacy SQL archive is outside the active migration directory', () => {
  assert.ok(fs.existsSync(archiveDir));
  assert.ok(fs.existsSync(path.join(archiveDir, 'README.md')));
  assert.ok(!files.some(name => name.includes('legacy-local-')));
});

test('global catalog pagination and inventory migration is additive and keeps stock unknown by default', () => {
  const migration = fs.readFileSync(path.join(migrationsDir, '20261214143000_global_catalog_pagination_inventory.sql'), 'utf8');
  assert.match(migration, /ADD COLUMN IF NOT EXISTS inventory_status text NOT NULL DEFAULT 'unknown'/i);
  assert.match(migration, /get_verified_storefront_products_page/);
  assert.match(migration, /REVOKE ALL[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE[\s\S]*TO service_role/i);
  assert.match(migration, /inventory_status <> 'out_of_stock'/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.product_categories/);
  assert.match(migration, /products_sync_category_reference/);
  assert.match(migration, /category_id uuid/);
});

test('affiliate-only database migration is pending, explicit, and does not publish products', () => {
  const migration = fs.readFileSync(path.join(migrationsDir, '20261214120000_enforce_affiliate_only_product_mode.sql'), 'utf8');
  assert.match(migration, /ALTER COLUMN mode SET DEFAULT 'affiliate'/i);
  assert.match(migration, /ALTER COLUMN mode SET NOT NULL/i);
  assert.match(migration, /CHECK \(mode = 'affiliate'\)/i);
  assert.doesNotMatch(migration, /UPDATE public\.products/i);
});

test('migration documentation records verified Production history and pending release gates', () => {
  const readme = fs.readFileSync(path.join(migrationsDir, 'README.md'), 'utf8');
  assert.match(readme, /26 applied migrations/);
  assert.match(readme, /20261212135616/);
  assert.match(readme, /20261214100000_add_consumer_psychology_agent\.sql/);
  assert.match(readme, /20261214120000_enforce_affiliate_only_product_mode\.sql/);
  assert.match(readme, /53 total rows, 53 affiliate mode/);
  assert.match(readme, /Do not run migrations or deploy Production/i);
});
