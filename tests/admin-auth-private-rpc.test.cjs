const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const route = fs.readFileSync(path.join(root, 'app/api/auth/route.js'), 'utf8');
const privateMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261208073617_admin_login_rate_limit.sql'), 'utf8');
const wrapperMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261214140000_expose_admin_login_rpc_safely.sql'), 'utf8');

test('admin login uses a public RPC wrapper while rate-limit storage remains private', () => {
  assert.match(privateMigration, /CREATE OR REPLACE FUNCTION private\.admin_login_gate\(/);
  assert.match(wrapperMigration, /CREATE OR REPLACE FUNCTION public\.admin_login_gate\(/);
  assert.match(wrapperMigration, /SELECT private\.admin_login_gate\(p_key_hash, p_action\)/);
  assert.match(wrapperMigration, /REVOKE ALL ON FUNCTION public\.admin_login_gate\(text, text\) FROM PUBLIC, anon, authenticated/i);
  assert.match(wrapperMigration, /GRANT EXECUTE ON FUNCTION public\.admin_login_gate\(text, text\) TO service_role/i);
  assert.equal((route.match(/db\.rpc\('admin_login_gate'/g) || []).length, 3);
  assert.doesNotMatch(route, /schema\('private'\)/);
});
