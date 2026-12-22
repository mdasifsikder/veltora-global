'use strict';

// Safe, credential-free smoke checks against Veltora's fixed production origin.
// No passwords, cookies, tokens, visitor data, writes or arbitrary targets.
const ORIGIN = 'https://veltora-global.vercel.app';
const checks = [];
function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ': ' + detail : ''));
}
async function request(path, options = {}) {
  return fetch(new URL(path, ORIGIN), {
    ...options,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000)
  });
}

async function main() {
  try {
    for (const path of ['/', '/robots.txt', '/sitemap.xml', '/ads.txt']) {
      const response = await request(path);
      record('GET ' + path, response.status === 200 && !response.headers.get('location'),
        'HTTP ' + response.status);
      if (path === '/') {
        const required = ['strict-transport-security', 'x-content-type-options',
          'referrer-policy', 'permissions-policy', 'x-frame-options'];
        for (const name of required) {
          record('homepage header ' + name, Boolean(response.headers.get(name)),
            response.headers.get(name) ? 'present' : 'missing');
        }
      }
      await response.body?.cancel().catch(() => {});
    }

    const admin = await request('/api/admin');
    record('unauthenticated GET /api/admin is denied', admin.status === 401,
      'HTTP ' + admin.status);
    await admin.body?.cancel().catch(() => {});

    const auth = await request('/api/auth');
    let authBody = null;
    try { authBody = await auth.json(); } catch {}
    record('GET /api/auth reports unauthenticated', auth.status === 200 &&
      authBody?.authenticated === false, 'HTTP ' + auth.status);

    const logout = await request('/api/auth', {
      method: 'DELETE',
      headers: { Origin: ORIGIN }
    });
    record('unauthenticated DELETE /api/auth cannot revoke sessions',
      logout.status === 401, 'HTTP ' + logout.status);
    await logout.body?.cancel().catch(() => {});
  } catch (error) {
    record('smoke test request', false, String(error?.name || 'Error'));
  }
  console.log(JSON.stringify({ origin: ORIGIN, checks }, null, 2));
  if (checks.some((check) => !check.ok)) process.exitCode = 1;
}

main().catch((error) => {
  console.error('Smoke test runner failed:', error?.name || 'Error');
  process.exitCode = 1;
});
