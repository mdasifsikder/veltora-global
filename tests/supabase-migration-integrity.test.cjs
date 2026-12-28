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
  '20261212135616','20261213100851','20261214150230','20261214161734',
  '20261214162500','20261214173913','20261214200858','20261215115900',
  '20261215132542','20261215151855','20261216075738','20261216080338','20261220071547','20261220092129','20261220193555','20261220204138','20261221131414','20261221132226','20261221140748','20261221145319','20261222113941','20261222123544','20261224061146'
];

test('active migrations match Production history plus explicitly staged release migrations', () => {
  const stagedReleaseVersions = ['20261221023000', '20261222190000', '20261228210000'];
  const expected = [...productionAppliedVersions, ...stagedReleaseVersions].sort();
  assert.deepEqual(versions, expected);
  assert.ok(files.some(name => name.startsWith('20261220071547_require_approved_advertiser_program_20261220')), 'the approved-advertiser gate must match its applied Supabase version');
  assert.ok(files.some(name => name.startsWith('20261220092129_storefront_cj_feed_price')), 'the CJ feed-price migration must match its applied Supabase version');
  assert.ok(files.some(name => name.startsWith('20261220193555_global_catalog_discovery_fallback')), 'the global discovery fallback migration must match its applied Supabase version');
  assert.ok(files.some(name => name.startsWith('20261220204138_agent_capability_descriptions')), 'the agent capability metadata migration must be staged for review');
  assert.ok(files.some(name => name.startsWith('20261222113941_security_definer_function_metadata_inventory_initial_apply')), 'the first recorded SECURITY DEFINER metadata inventory migration must be represented');
  assert.ok(files.some(name => name.startsWith('20261222123544_security_definer_function_metadata_inventory')), 'the corrected SECURITY DEFINER metadata inventory migration must match Production');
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

test('affiliate-only database constraint is applied, explicit, and does not publish products', () => {
  const migration = fs.readFileSync(path.join(migrationsDir, '20261216080338_enforce_affiliate_only_product_mode.sql'), 'utf8');
  assert.match(migration, /ALTER COLUMN mode SET DEFAULT 'affiliate'/i);
  assert.match(migration, /ALTER COLUMN mode SET NOT NULL/i);
  assert.match(migration, /CHECK \(mode = 'affiliate'\)/i);
  assert.doesNotMatch(migration, /UPDATE public\.products/i);
});

test('migration documentation records verified Production history and applied release gates', () => {
  const readme = fs.readFileSync(path.join(migrationsDir, 'README.md'), 'utf8');
  assert.match(readme, /46 applied migrations/);
  assert.match(readme, /20261212135616/);
  assert.match(readme, /legacy-unapplied-20261214100000_add_consumer_psychology_agent\.sql/);
  assert.match(readme, /20261216080338\s+enforce_affiliate_only_product_mode/);
  assert.match(readme, /20261220193555\s+global_catalog_discovery_fallback/);
  assert.match(readme, /production deployment is still pending/i);
});
