'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migrationsDir = path.join(root, 'supabase', 'migrations');
const files = fs.readdirSync(migrationsDir).filter(name => name.endsWith('.sql')).sort();
const versions = files.map(name => name.split('_')[0]);

test('active Supabase migrations use unique 14-digit timestamp versions', () => {
  assert.ok(files.length >= 25, 'expected the reconstructed baseline, remote history and pending application migration');
  assert.ok(versions.every(version => /^\d{14}$/.test(version)), 'every migration must use a 14-digit timestamp');
  assert.equal(new Set(versions).size, versions.length, 'migration timestamp versions must be unique');
  assert.deepEqual(versions, [...versions].sort(), 'migration files must sort in version order');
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
