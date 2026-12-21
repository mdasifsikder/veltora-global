'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const serverAdmin = read('lib/server-admin.js');
const authRoute = read('app/api/auth/route.js');
const protectedRoutes = [
  'app/api/admin/route.js',
  'app/api/admin/prospects/route.js',
  'app/api/admin/networks/route.js',
  'app/api/admin/networks/credentials/route.js',
  'app/api/admin/ceo-chat/route.js',
  'app/api/admin/networks/cj/import/route.js',
  'app/api/admin/networks/cj/discover/route.js',
  'app/api/admin/networks/cj/test/route.js',
  'app/api/admin/networks/cj/prospects/route.js',
  'app/api/admin/networks/ebay/search/route.js',
  'app/api/agent-run/route.js'
].map(read);

test('admin sessions have unique server records and expire within 30 minutes', () => {
  assert.match(serverAdmin, /randomUUID/);
  assert.match(serverAdmin, /SESSION_SECONDS = 30 \* 60/);
  assert.match(serverAdmin, /from\('admin_sessions'\)\.insert\(\{ id: jti, expires_at: expiresAt \}\)/);
  assert.match(serverAdmin, /jti,/);
});

test('every admin verification checks the live unrevoked server record and fails closed', () => {
  assert.match(serverAdmin, /from\('admin_sessions'\)[\s\S]*?is\('revoked_at', null\)[\s\S]*?maybeSingle\(\)/);
  assert.match(serverAdmin, /return !error && Boolean\(activeSession\)/);
  for (const source of protectedRoutes) assert.match(source, /await verifyAdminSession\(/);
});

test('logout requires an active admin session before revoking sessions or clearing the cookie', () => {
  const authCheck = authRoute.indexOf("await verifyAdminSession(req.cookies.get(adminCookieName())?.value, db)");
  const revoke = authRoute.indexOf("from('admin_sessions').update({ revoked_at: new Date().toISOString() })");
  assert.ok(authCheck >= 0 && revoke > authCheck, 'session validation must precede revocation');
  assert.match(authRoute, /if \(!activeAdmin\)[\s\S]*?status: 401/);
  assert.match(authRoute, /from\('admin_sessions'\)\.update\(\{ revoked_at: new Date\(\)\.toISOString\(\) \}\)\.is\('revoked_at', null\)/);
  assert.ok(authRoute.indexOf('Admin session revocation failed') < authRoute.indexOf("response.cookies.set(adminCookieName(), '',"));
  assert.match(authRoute, /await verifyAdminSession\(/);
  assert.match(authRoute, /await createAdminSession\(db\)/);
});

test('admin session storage is private and inaccessible to browser roles', () => {
  const migration = read('supabase/migrations/20261221145319_admin_session_server_revocation.sql');
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.admin_sessions/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.admin_sessions FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.admin_sessions TO service_role/);
});
