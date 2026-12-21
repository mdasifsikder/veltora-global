'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app', 'api', 'agent-run', 'route.js'), 'utf8');

test('security auditor has a daily gated passive baseline job', () => {
  assert.match(route, /id:'security-auditor',title:'Daily Veltora Passive Security Baseline'/);
  assert.match(route, /shouldAutoScheduleAgent\(job\)/);
  assert.match(route, /if\(!control\?\.enabled\|\|control\.integration_status!=='ready'\)continue/);
  assert.match(route, /'security-auditor'\]\)/);
});

test('worker runs only the read-only allowlisted passive audit for Security Agent', () => {
  assert.match(route, /import passiveSecurityAudit from .*passive-security-audit\.cjs/);
  assert.match(route, /const audit=await runPassiveSecurityAudit\(\)/);
  assert.match(route, /db\.rpc\('security_rls_inventory'\)/);
  assert.match(route, /db\.rpc\('security_storage_inventory'\)/);
  assert.match(route, /getAdminSessionSecurityMetadata\(\)/);
  assert.match(route, /storage_objects_public_access_without_rls/);
  assert.match(route, /admin_session_no_server_side_revocation/);
  assert.match(route, /database_public_access_without_rls/);
  assert.match(route, /Database inspection is limited to public-schema table RLS.*ACL metadata/);
  assert.match(route, /Admin authentication was reviewed as code-owned session-design metadata only/);
  assert.match(route, /Storage inspection is limited to bucket settings and storage\.objects RLS\/ACL/);
  assert.match(route, /Source-code vulnerability scanning, active penetration testing and third-party systems were not tested/);
  assert.match(route, /No remediation, blocking, account changes, visitor-data access or secret operations were performed/);
  assert.match(route, /This is a bounded passive baseline, not a penetration test/);
});
