'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSecurityReviewRequest, sanitizeFinding } = require('../lib/security-finding-handoff.cjs');

test('creates a private review request only for recognized passive findings', () => {
  const request = buildSecurityReviewRequest({
    mode: 'passive_read_only',
    checkedAt: '2026-12-21T12:00:00.000Z',
    target: 'https://attacker.invalid',
    findings: [
      { id: 'missing_hsts', severity: 'low', path: '/' },
      { id: 'server_error_on_public_route', severity: 'medium', path: '/robots.txt', status: 503 }
    ]
  }, { taskId: 42 });
  assert.equal(request.riskLevel, 'medium');
  assert.equal(request.payload.target, 'https://veltora-global.vercel.app');
  assert.equal(request.payload.execution_authorized, false);
  assert.equal(request.payload.findings.length, 2);
  assert.match(request.explanation, /human-reviewed remediation plan/);
});

test('drops unknown findings, arbitrary paths, header values and attacker-controlled fields', () => {
  const safe = sanitizeFinding({
    id: 'missing_baseline_security_headers',
    severity: 'high',
    path: '/admin?token=secret',
    headers: ['x-content-type-options', 'set-cookie'],
    responseBody: 'private data',
    secret: 'never persist'
  });
  assert.deepEqual(safe, {
    id: 'missing_baseline_security_headers',
    severity: 'low',
    headers: ['x-content-type-options']
  });
  assert.deepEqual(sanitizeFinding({id:'database_public_access_without_rls',severity:'medium',tables:['products','bad-name;drop'] }),{id:'database_public_access_without_rls',severity:'medium',tables:['products']});
  assert.deepEqual(sanitizeFinding({id:'admin_session_no_server_side_revocation',severity:'low'}),{id:'admin_session_no_server_side_revocation',severity:'low'});
  assert.deepEqual(sanitizeFinding({id:'storage_objects_public_access_without_rls',severity:'medium'}),{id:'storage_objects_public_access_without_rls',severity:'medium'});
  assert.equal(sanitizeFinding({ id: 'unknown', path: '/' }), null);
});

test('does not create handoff for clean scans or non-passive reports', () => {
  assert.equal(buildSecurityReviewRequest({ mode: 'passive_read_only', findings: [] }), null);
  assert.equal(buildSecurityReviewRequest({ mode: 'penetration_test', findings: [{ id: 'missing_hsts' }] }), null);
});
