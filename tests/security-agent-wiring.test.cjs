'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app', 'api', 'agent-run', 'route.js'), 'utf8');
const events = fs.readFileSync(path.join(__dirname, '..', 'lib', 'agent-event-catalog.cjs'), 'utf8');

test('security auditor has a daily gated passive baseline job', () => {
  assert.match(events, /security-auditor.*Daily Veltora Passive Security Baseline/);
  assert.match(route, /shouldAutoScheduleAgent\(job\)/);
  assert.match(route, /if\(!control\?\.enabled\|\|control\.integration_status!=='ready'\)continue/);
  assert.match(route, /'security-auditor'\]\)/);
});

test('worker runs only the read-only allowlisted passive audit for Security Agent', () => {
  assert.match(route, /import passiveSecurityAudit from .*passive-security-audit\.cjs/);
  assert.match(route, /const audit=await runPassiveSecurityAudit\(\)/);
  assert.match(route, /db\.rpc\('security_rls_inventory'\)/);
  assert.match(route, /db\.rpc\('security_storage_inventory'\)/);
  assert.match(route, /db\.rpc\('security_function_inventory'\)/);
  assert.match(route, /security_definer_function_public_execute_without_safe_search_path/);
  assert.match(route, /getAdminSessionSecurityMetadata\(\)/);
  assert.match(route, /storage_objects_public_access_without_rls/);
  assert.match(route, /admin_session_no_server_side_revocation/);
  assert.match(route, /database_public_access_without_rls/);
  assert.match(route, /Database inspection is limited to public-schema table RLS.*ACL metadata/);
  assert.match(route, /Admin authentication was reviewed as code-owned session-design metadata only/);
  assert.match(route, /Storage inspection is limited to bucket settings and storage\.objects RLS\/ACL/);
  assert.match(route, /SECURITY DEFINER inspection is limited to public-schema function names, execution grants and safe search_path metadata/);
  assert.match(route, /Source-code vulnerability scanning, active penetration testing and third-party systems were not tested/);
  assert.match(route, /No remediation, blocking, account changes, visitor-data access or secret operations were performed/);
  assert.match(route, /This is a bounded passive baseline, not a penetration test/);
});

const adminSessionSource = fs.readFileSync(path.join(__dirname, '..', 'lib', 'server-admin.js'), 'utf8');
const authRouteSource = fs.readFileSync(path.join(__dirname, '..', 'app', 'api', 'auth', 'route.js'), 'utf8');
const storageMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261221140748_security_storage_auth_metadata_inventory.sql'), 'utf8');

test('admin session metadata reflects the implemented server-backed revocable cookie design', () => {
  assert.match(adminSessionSource, /const SESSION_SECONDS = 30 \* 60/);
  assert.match(adminSessionSource, /mechanism: 'hmac_signed_cookie_with_server_side_session_store'/);
  assert.match(adminSessionSource, /server_side_revocation: true/);
  assert.match(adminSessionSource, /max_lifetime_seconds: SESSION_SECONDS/);
  assert.match(authRouteSource, /httpOnly: true/);
  assert.match(authRouteSource, /secure: process\.env\.NODE_ENV === 'production'/);
  assert.match(authRouteSource, /sameSite: 'strict'/);
  assert.match(adminSessionSource, /server_side_session_store: true/);
  assert.match(authRouteSource, /from\('admin_sessions'\)\.update/);
});

test('storage inventory RPC is service-role-only and never returns object contents', () => {
  assert.match(storageMigration, /CREATE OR REPLACE FUNCTION public\.security_storage_inventory\(\)/);
  assert.match(storageMigration, /FROM storage\.buckets/);
  assert.match(storageMigration, /pg_catalog\.pg_policies/);
  assert.match(storageMigration, /REVOKE ALL ON FUNCTION public\.security_storage_inventory\(\) FROM PUBLIC, anon, authenticated/);
  assert.match(storageMigration, /GRANT EXECUTE ON FUNCTION public\.security_storage_inventory\(\) TO service_role/);
  assert.doesNotMatch(storageMigration, /FROM storage\.objects\s*;/i);
});
