'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/go/[id]/route.js'), 'utf8');

test('affiliate click route distinguishes database failures from unavailable products', () => {
  assert.match(source, /if \(marketError\) \{[\s\S]*?status: 503/);
  assert.match(source, /if \(!isCurrentAvailableMarket\(market\)\)[\s\S]*?status: 404/);
  assert.match(source, /if \(error\) \{[\s\S]*?product lookup failed[\s\S]*?status: 503/);
});

test('affiliate click analytics insert errors are logged without breaking the tracked redirect', () => {
  assert.match(source, /const \{ error: clickError \} = await db\.from\('affiliate_clicks'\)\.insert/);
  assert.match(source, /analytics insert failed/);
  assert.match(source, /analytics insert threw/);
  const analyticsEnd = source.indexOf('// Keep the affiliate network');
  const redirectAt = source.indexOf('return NextResponse.redirect(trackingDestination.toString(), 302)');
  assert.ok(analyticsEnd > 0 && redirectAt > analyticsEnd, 'tracked redirect must remain after best-effort analytics');
});

test('affiliate click error logs never include credential or destination URL fields', () => {
  const logCalls = source.match(/console\.error\([^;]+/gs) || [];
  for (const call of logCalls) {
    assert.doesNotMatch(call, /trackingUrl|merchantDestination|api_token|Authorization/i);
  }
});
