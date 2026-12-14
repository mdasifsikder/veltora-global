'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('owner-created and owner-edited products are always saved as affiliate products', () => {
  const admin = read('app/api/admin/route.js');
  assert.match(admin, /mode:\s*'affiliate'/);
});

test('all CJ product import paths create affiliate-mode drafts', () => {
  const manualImport = read('app/api/admin/networks/cj/import/route.js');
  const autonomousImport = read('app/api/agent-run/route.js');
  assert.match(manualImport, /mode:\s*'affiliate'/);
  assert.match(autonomousImport, /mode:\s*'affiliate'/);
  assert.match(manualImport, /is_published:\s*false/);
  assert.match(autonomousImport, /is_published:false/);
});

test('new local catalog schemas default to affiliate mode, never dropshipping', () => {
  const baseline = read('supabase/migrations_archive/20261204161746_initial_schema_baseline.sql');
  assert.match(baseline, /mode text NOT NULL DEFAULT 'affiliate'/i);
  assert.doesNotMatch(baseline, /mode text[^,;]*DEFAULT\s*'dropshipping'/i);
});
