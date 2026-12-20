'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  readServiceAccount,
  buildServiceAccountAssertion,
  getGoogleReadOnlyAnalytics
} = require('../lib/google-readonly-analytics.cjs');

function serviceAccount() {
  const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    client_email: 'veltora-readonly@example.iam.gserviceaccount.com',
    private_key: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    public_key: pair.publicKey
  };
}

test('reads service-account credentials from JSON or split environment variables', () => {
  const account = serviceAccount();
  assert.equal(readServiceAccount({ GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(account) }).client_email, account.client_email);
  assert.equal(readServiceAccount({ GOOGLE_CLIENT_EMAIL: account.client_email, GOOGLE_PRIVATE_KEY: account.private_key.replace(/\n/g, '\\n') }).client_email, account.client_email);
  assert.equal(readServiceAccount({}), null);
});

test('builds a valid signed JWT assertion with only requested read-only scopes', () => {
  const account = serviceAccount();
  const assertion = buildServiceAccountAssertion(account, ['https://www.googleapis.com/auth/analytics.readonly'], 1800000000);
  const parts = assertion.split('.');
  assert.equal(parts.length, 3);
  const unsigned = parts[0] + '.' + parts[1];
  assert.equal(crypto.verify('RSA-SHA256', Buffer.from(unsigned), account.public_key, Buffer.from(parts[2], 'base64url')), true);
  const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  assert.equal(claims.iat, 1800000000);
  assert.equal(claims.exp, 1800003600);
  assert.equal(claims.scope, 'https://www.googleapis.com/auth/analytics.readonly');
});

test('does not call Google when service account or property/site configuration is missing', async () => {
  let calls = 0;
  const result = await getGoogleReadOnlyAnalytics({ env: { GA4_PROPERTY_ID: '12345' }, fetchImpl: async () => { calls++; } });
  assert.equal(result.status, 'not_configured');
  assert.ok(result.missing.includes('GOOGLE_SERVICE_ACCOUNT_JSON (or GOOGLE_CLIENT_EMAIL + GOOGLE_PRIVATE_KEY)'));
  assert.equal(calls, 0);
});

test('fetches GA4 and Search Console reports using read-only scopes and summarizes real provider rows', async () => {
  const account = serviceAccount();
  const calls = [];
  const env = {
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(account),
    GA4_PROPERTY_ID: '123456789',
    GOOGLE_SEARCH_CONSOLE_SITE_URL: 'https://veltora-global.vercel.app/'
  };
  const result = await getGoogleReadOnlyAnalytics({
    env,
    now: new Date('2026-12-21T00:00:00.000Z'),
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      if (url.includes('oauth2.googleapis.com/token')) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'read-only-token' }) };
      }
      if (url.includes('analyticsdata.googleapis.com')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            rowCount: 1,
            dimensionHeaders: [{ name: 'sessionDefaultChannelGroup' }, { name: 'landingPagePlusQueryString' }],
            metricHeaders: [{ name: 'sessions' }, { name: 'totalUsers' }, { name: 'engagedSessions' }, { name: 'conversions' }],
            rows: [{ dimensionValues: [{ value: 'Organic Search' }, { value: '/products/demo' }], metricValues: [{ value: '21' }, { value: '18' }, { value: '16' }, { value: '2' }] }]
          })
        };
      }
      return {
        ok: true, status: 200,
        json: async () => ({ rows: [{ keys: ['best software', 'https://veltora-global.vercel.app/products/demo', 'usa'], clicks: 5, impressions: 80, ctr: 0.0625, position: 7.2 }] })
      };
    }
  });
  assert.equal(result.status, 'connected');
  assert.equal(result.ga4.rowCount, 1);
  assert.equal(result.ga4.rows[0].metrics[0].value, '21');
  assert.equal(result.searchConsole.rows[0].query, 'best software');
  assert.equal(result.searchConsole.startDate, '2026-12-12');
  assert.equal(result.searchConsole.endDate, '2026-12-18');
  assert.equal(calls.length, 3);
  const assertion = new URLSearchParams(calls[0].init.body).get('assertion');
  const claims = JSON.parse(Buffer.from(assertion.split('.')[1], 'base64url').toString('utf8'));
  assert.match(claims.scope, /analytics\.readonly/);
  assert.match(claims.scope, /webmasters\.readonly/);
  const ga4Body = JSON.parse(calls[1].init.body);
  assert.equal(ga4Body.dateRanges[0].endDate, 'yesterday');
  const gscBody = JSON.parse(calls[2].init.body);
  assert.deepEqual(gscBody.dimensions, ['query', 'page', 'country']);
  assert.equal(gscBody.dataState, 'final');
});

test('reports provider authorization failures without exposing credentials', async () => {
  const account = serviceAccount();
  const result = await getGoogleReadOnlyAnalytics({
    env: { GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(account), GA4_PROPERTY_ID: '123' },
    fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ error: 'permission denied' }) })
  });
  assert.equal(result.status, 'error');
  assert.match(result.error, /HTTP 403/);
  assert.doesNotMatch(JSON.stringify(result), /BEGIN PRIVATE KEY|veltora-readonly@example/);
});
