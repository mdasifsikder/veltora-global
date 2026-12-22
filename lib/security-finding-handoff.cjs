'use strict';

// Convert the bounded passive scanner output into a private, owner-review request.
// Keep only code-owned route paths and allowlisted finding fields; never persist
// response bodies, header values, cookies, visitor data, arbitrary URLs or secrets.
const ALLOWED_PATHS = new Set(['/', '/robots.txt', '/sitemap.xml', '/ads.txt']);
const SAFE_FINDING_IDS = new Set([
  'missing_baseline_security_headers',
  'missing_frame_ancestors_or_x_frame_options',
  'missing_hsts',
  'unexpected_redirect',
  'server_error_on_public_route',
  'expected_public_resource_missing',
  'public_route_check_failed',
  'database_public_access_without_rls',
  'storage_objects_public_access_without_rls',
  'admin_session_no_server_side_revocation',
  'security_definer_function_public_execute_without_fixed_search_path'
]);
const SAFE_SEVERITIES = new Set(['low', 'medium']);

function sanitizeFinding(finding) {
  if (!finding || !SAFE_FINDING_IDS.has(String(finding.id || ''))) return null;
  const safe = {
    id: String(finding.id),
    severity: SAFE_SEVERITIES.has(finding.severity) ? finding.severity : 'low'
  };
  if (finding.path && ALLOWED_PATHS.has(String(finding.path))) safe.path = String(finding.path);
  if (Number.isInteger(finding.status) && finding.status >= 0 && finding.status <= 599) safe.status = finding.status;
  if (Array.isArray(finding.tables)) {
    safe.tables = finding.tables.map(String).filter((name) => /^[a-z0-9_]{1,63}$/.test(name)).slice(0, 20);
  }
  if (Array.isArray(finding.headers)) {
    const allowed = new Set(['x-content-type-options', 'referrer-policy', 'permissions-policy']);
    safe.headers = finding.headers.map(String).filter((name) => allowed.has(name));
  }
  if (Array.isArray(finding.functions)) {
    safe.functions = finding.functions.map(String).filter((name) => /^[a-z0-9_]{1,63}$/i.test(name)).slice(0, 20);
  }
  return safe;
}

function buildSecurityReviewRequest(audit, { taskId } = {}) {
  if (!audit || audit.mode !== 'passive_read_only' || !Array.isArray(audit.findings)) return null;
  const findings = audit.findings.map(sanitizeFinding).filter(Boolean);
  if (!findings.length) return null;
  const highSeverity = findings.some((finding) => finding.severity === 'medium');
  const summary = findings.map((finding) =>
    [finding.severity.toUpperCase(), finding.id, finding.path || '', ...(finding.tables || []), finding.status ? 'HTTP ' + finding.status : '']
      .filter(Boolean).join(' — ')
  ).join('\n');
  return {
    title: 'Security findings require developer review' + (taskId ? ' — audit #' + String(taskId).slice(0, 24) : ''),
    explanation:
      'The read-only Veltora public-route baseline found items that need owner review. ' +
      'This request is a private handoff only; it does not authorize code changes, deployment, firewall changes, secret rotation or external testing. ' +
      'Developer Agent currently lacks verified autonomous GitHub write/deploy capability, so a human-reviewed remediation plan and PR are required.\n\n' +
      summary,
    riskLevel: highSeverity ? 'medium' : 'low',
    payload: {
      source: 'security-auditor',
      handoff_type: 'private_owner_review',
      task_id: Number.isSafeInteger(Number(taskId)) ? Number(taskId) : null,
      audit_mode: 'passive_read_only',
      checked_at: typeof audit.checkedAt === 'string' ? audit.checkedAt.slice(0, 40) : null,
      target: 'https://veltora-global.vercel.app',
      findings,
      developer_agent_status: 'approval_required',
      execution_authorized: false
    }
  };
}

module.exports = { ALLOWED_PATHS, SAFE_FINDING_IDS, sanitizeFinding, buildSecurityReviewRequest };
