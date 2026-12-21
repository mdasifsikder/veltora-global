'use strict';

// Read-only production baseline checks. Targets and paths are code-owned;
// callers cannot supply arbitrary URLs. Redirects are never followed.
const ALLOWED_ORIGINS = Object.freeze(['https://veltora-global.vercel.app']);
const CHECK_PATHS = Object.freeze(['/', '/robots.txt', '/sitemap.xml', '/ads.txt']);
const REQUIRED_HEADERS = Object.freeze([
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy'
]);

function normalizeOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !ALLOWED_ORIGINS.includes(url.origin)) {
    throw new Error('Security audit target is outside the Veltora-owned origin allowlist.');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('Security audit target must be a clean HTTPS origin.');
  }
  return url.origin;
}

function assessHeaders(headers) {
  const get = (name) => String(headers?.get?.(name) || '').trim();
  const missing = REQUIRED_HEADERS.filter((name) => !get(name));
  const hasFrameProtection = /frame-ancestors/i.test(get('content-security-policy')) ||
    Boolean(get('x-frame-options'));
  const findings = [];
  if (missing.length) findings.push({
    id: 'missing_baseline_security_headers',
    severity: 'low',
    headers: missing
  });
  if (!hasFrameProtection) findings.push({
    id: 'missing_frame_ancestors_or_x_frame_options',
    severity: 'low'
  });
  if (!get('strict-transport-security')) findings.push({
    id: 'missing_hsts',
    severity: 'low'
  });
  return findings;
}

async function runPassiveSecurityAudit(options = {}) {
  const origin = normalizeOrigin(options.origin || ALLOWED_ORIGINS[0]);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is unavailable for the passive security audit.');
  const timeoutMs = Math.min(8000, Math.max(1000, Number(options.timeoutMs) || 5000));
  const checks = [];
  const findings = [];

  for (const path of CHECK_PATHS) {
    const url = new URL(path, origin);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url.toString(), {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal: controller.signal,
        headers: { accept: path === '/' ? 'text/html' : 'text/plain, application/xml, */*' }
      });
      const status = Number(response.status || 0);
      const redirected = status >= 300 && status < 400;
      const check = { path, status, redirected, contentType: String(response.headers?.get?.('content-type') || '').slice(0, 100) };
      checks.push(check);
      if (redirected) findings.push({ id: 'unexpected_redirect', severity: 'low', path, status });
      if (status >= 500) findings.push({ id: 'server_error_on_public_route', severity: 'medium', path, status });
      if (status === 404 && path !== '/ads.txt') findings.push({ id: 'expected_public_resource_missing', severity: 'low', path });
      if (path === '/' && status >= 200 && status < 300) {
        findings.push(...assessHeaders(response.headers).map((finding) => ({ ...finding, path })));
      }
      // Do not read response bodies: this avoids collecting visitor data or page content.
      try { response.body?.cancel?.(); } catch {}
    } catch (error) {
      checks.push({ path, status: 0, error: error?.name === 'AbortError' ? 'timeout' : 'request_failed' });
      findings.push({ id: 'public_route_check_failed', severity: 'low', path });
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    status: findings.some((finding) => finding.severity === 'medium') ? 'findings' : 'completed',
    mode: 'passive_read_only',
    target: origin,
    checkedAt: new Date().toISOString(),
    requestCount: checks.length,
    checks,
    findings,
    limitations: [
      'Only four fixed public routes on the Veltora-owned production origin were checked.',
      'No response bodies, cookies, tokens, visitor records, or personal data were collected.',
      'This is not a penetration test and does not inspect authentication, database RLS, storage, source code, or third-party systems.',
      'No blocking, account changes, secret rotation, or remediation actions were performed.'
    ]
  };
}

module.exports = { ALLOWED_ORIGINS, CHECK_PATHS, normalizeOrigin, assessHeaders, runPassiveSecurityAudit };
