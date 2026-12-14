const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app/api/auth/route.js'), 'utf8');
const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/20261208073617_admin_login_rate_limit.sql'), 'utf8');

test('admin login calls the rate-limit RPC in the schema where its migration creates it', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION private\.admin_login_gate\(/);
  assert.match(route, /const loginGate = db\.schema\('private'\)/);
  assert.equal((route.match(/loginGate\.rpc\('admin_login_gate'/g) || []).length, 3);
  assert.doesNotMatch(route, /\bdb\.rpc\('admin_login_gate'/);
});
