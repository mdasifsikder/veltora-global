'use strict';

const crypto = require('node:crypto');

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

function readServiceAccount(env = process.env) {
  if (env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
      if (parsed?.client_email && parsed?.private_key) return parsed;
    } catch {
      return null;
    }
  }
  if (env.GOOGLE_CLIENT_EMAIL && env.GOOGLE_PRIVATE_KEY) {
    return {
      client_email: env.GOOGLE_CLIENT_EMAIL,
      private_key: String(env.GOOGLE_PRIVATE_KEY).replace(/\\n/g, '\n'),
      token_uri: 'https://oauth2.googleapis.com/token'
    };
  }
  return null;
}

function buildServiceAccountAssertion(account, scopes, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!account?.client_email || !account?.private_key) throw new Error('Google read-only service account credentials are incomplete.');
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(JSON.stringify({
    iss: account.client_email,
    scope: scopes.join(' '),
    aud: account.token_uri || 'https://oauth2.googleapis.com/token',
    iat: nowSeconds,
    exp: nowSeconds + 3600
  }));
  const unsigned = header + '.' + claims;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), account.private_key).toString('base64url');
  return unsigned + '.' + signature;
}

async function requestAccessToken(account, scopes, fetchImpl, nowSeconds) {
  const assertion = buildServiceAccountAssertion(account, scopes, nowSeconds);
  const response = await fetchImpl(account.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    }).toString(),
    signal: AbortSignal.timeout(12000),
    cache: 'no-store'
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) throw new Error('Google OAuth token request failed (HTTP ' + response.status + ').');
  return payload.access_token;
}

function getUtcDateOffset(date, offsetDays) {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + offsetDays);
  return value.toISOString().slice(0, 10);
}

async function fetchGa4Report(propertyId, token, fetchImpl) {
  const response = await fetchImpl('https://analyticsdata.googleapis.com/v1beta/properties/' + encodeURIComponent(propertyId) + ':runReport', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dateRanges: [{ startDate: '7daysAgo', endDate: 'yesterday' }],
      dimensions: [{ name: 'sessionDefaultChannelGroup' }, { name: 'landingPagePlusQueryString' }],
      metrics: [{ name: 'sessions' }, { name: 'totalUsers' }, { name: 'engagedSessions' }, { name: 'conversions' }],
      limit: 100
    }),
    signal: AbortSignal.timeout(15000),
    cache: 'no-store'
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error('GA4 Data API failed (HTTP ' + response.status + ').');
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  const metrics = payload.metricHeaders || [];
  const dimensions = payload.dimensionHeaders || [];
  return {
    rowCount: Number(payload.rowCount || rows.length),
    rows: rows.slice(0, 30).map(row => ({
      dimensions: (row.dimensionValues || []).map((item, index) => ({ name: dimensions[index]?.name || 'dimension_' + index, value: item.value })),
      metrics: (row.metricValues || []).map((item, index) => ({ name: metrics[index]?.name || 'metric_' + index, value: item.value }))
    }))
  };
}

async function fetchSearchConsoleReport(siteUrl, token, fetchImpl, now = new Date()) {
  const endDate = getUtcDateOffset(now, -3);
  const startDate = getUtcDateOffset(now, -9);
  const endpoint = 'https://searchconsole.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(siteUrl) + '/searchAnalytics/query';
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      startDate,
      endDate,
      dimensions: ['query', 'page', 'country'],
      searchType: 'web',
      dataState: 'final',
      rowLimit: 100
    }),
    signal: AbortSignal.timeout(15000),
    cache: 'no-store'
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error('Search Console API failed (HTTP ' + response.status + ').');
  return {
    startDate,
    endDate,
    rows: (Array.isArray(payload.rows) ? payload.rows : []).slice(0, 50).map(row => ({
      query: row.keys?.[0] || '',
      page: row.keys?.[1] || '',
      country: row.keys?.[2] || '',
      clicks: Number(row.clicks || 0),
      impressions: Number(row.impressions || 0),
      ctr: Number(row.ctr || 0),
      position: Number(row.position || 0)
    }))
  };
}

async function getGoogleReadOnlyAnalytics(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const now = options.now || new Date();
  const propertyId = String(env.GA4_PROPERTY_ID || '').trim();
  const siteUrl = String(env.GOOGLE_SEARCH_CONSOLE_SITE_URL || '').trim();
  const account = readServiceAccount(env);
  const missing = [];
  if (!account) missing.push('GOOGLE_SERVICE_ACCOUNT_JSON (or GOOGLE_CLIENT_EMAIL + GOOGLE_PRIVATE_KEY)');
  if (!propertyId) missing.push('GA4_PROPERTY_ID');
  if (!siteUrl) missing.push('GOOGLE_SEARCH_CONSOLE_SITE_URL');
  if (!account || (!propertyId && !siteUrl)) {
    return { status: 'not_configured', missing, ga4: null, searchConsole: null };
  }
  if (typeof fetchImpl !== 'function') return { status: 'unavailable', error: 'Fetch is unavailable.', ga4: null, searchConsole: null };

  const scopes = [];
  if (propertyId) scopes.push('https://www.googleapis.com/auth/analytics.readonly');
  if (siteUrl) scopes.push('https://www.googleapis.com/auth/webmasters.readonly');
  let token;
  try {
    token = await requestAccessToken(account, scopes, fetchImpl, Math.floor(now.getTime() / 1000));
  } catch (error) {
    return { status: 'error', error: String(error?.message || 'Google OAuth failed.').slice(0, 180), ga4: null, searchConsole: null };
  }

  const result = { status: 'connected', missing, ga4: null, searchConsole: null, errors: [] };
  if (propertyId) {
    try { result.ga4 = await fetchGa4Report(propertyId, token, fetchImpl); }
    catch (error) { result.errors.push(String(error?.message || 'GA4 report unavailable.').slice(0, 180)); }
  }
  if (siteUrl) {
    try { result.searchConsole = await fetchSearchConsoleReport(siteUrl, token, fetchImpl, now); }
    catch (error) { result.errors.push(String(error?.message || 'Search Console report unavailable.').slice(0, 180)); }
  }
  if (result.errors.length === scopes.length) result.status = 'error';
  else if (result.errors.length) result.status = 'partial';
  return result;
}

module.exports = {
  readServiceAccount,
  buildServiceAccountAssertion,
  getGoogleReadOnlyAnalytics
};
