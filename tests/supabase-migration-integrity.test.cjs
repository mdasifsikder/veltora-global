'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migrationsDir = path.join(root, 'supabase', 'migrations');
const files = fs.readdirSync(migrationsDir).filter(name => name.endsWith('.sql')).sort();
const versions = files.map(name => name.split('_')[0]);
const historicallyMatchedAppliedVersions = [
  '20261204161747','20261204161753','20261204161756','20261204183740',
  '20261204200417','20261204201633','20261204204714','20261204204718',
  '20261205174745','20261206045504','20261206104610','20261208060945',
  '20261208063648','20261208063932','20261208070107','20261208070937',
  '20261208073617','20261208073635','20261208090030','20261208132142',
  '20261208132431','20261208132653','20261210071933'
];

test('active Supabase migrations use unique 14-digit timestamp versions', () => {
  assert.ok(files.length >= 25, 'expected the reconstructed baseline, remote history and pending application migration');
  assert.ok(versions.every(version => /^\d{14}$/.test(version)), 'every migration must use a 14-digit timestamp');
  assert.equal(new Set(versions).size, versions.length, 'migration timestamp versions must be unique');
  assert.deepEqual(versions, [...versions].sort(), 'migration files must sort in version order');
  assert.ok(historicallyMatchedAppliedVersions.every(version => versions.includes(version)), 'all 23 historically matched remote versions must remain present');
});

test('baseline is idempotent and includes pre-history schema objects required by later migrations', () => {
  const baseline = fs.readFileSync(path.join(migrationsDir, '20261204161746_initial_schema_baseline.sql'), 'utf8');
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
});

test('legacy SQL archive is outside the active migrations directory', () => {
  const archive = path.join(root, 'supabase', 'migrations_archive');
  assert.ok(fs.existsSync(archive));
  assert.ok(fs.existsSync(path.join(archive, 'README.md')));
  assert.ok(!files.some(name => name.includes('create_store_tables') || name.includes('fast_verified_storefront_search')));
});

test('migration documentation records the verified remote history drift and pending release gate', () => {
  const readme = fs.readFileSync(path.join(migrationsDir, 'README.md'), 'utf8');
  assert.match(readme, /26 applied migrations/);
  assert.match(readme, /20261212135616/);
  assert.match(readme, /20261214100000_add_consumer_psychology_agent\.sql/);
  assert.match(readme, /do not apply migrations yet/i);
  assert.match(readme, /53 existing unpublished product rows/);
});
