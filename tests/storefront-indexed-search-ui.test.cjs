'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/page.js'), 'utf8');

test('storefront calls indexed server search only after local catalog has no match', () => {
  assert.ok(source.includes('serverSearchLoading'));
  assert.ok(source.includes('filtered.length>0'));
  assert.ok(source.includes("fetch('/api/smart-search'"));
  assert.ok(source.includes('},180);'));
});

test('server search responses are scoped to the current query and preserve current results', () => {
  assert.ok(source.includes('serverSearchTerm===query.trim()'));
  assert.ok(source.includes('filtered.length>0&&serverSearchTerm!==term'));
  assert.ok(source.includes('setServerSearchTerm(term)'));
  assert.ok(source.includes('new AbortController()'));
  assert.ok(source.includes('controller.abort()'));
});

test('partner network search waits for indexed local search to finish', () => {
  assert.ok(source.includes('serverSearchLoading||'));
  assert.ok(source.includes('serverSearchTerm!==term'));
});

test('storefront retains a searchable and scrollable full country and territory selector', () => {
  const match = source.match(/const COUNTRY_CODES='([^']+)'/);
  assert.ok(match, 'ISO region list should be present');
  assert.ok(match[1].split(' ').length >= 240, 'full country and territory list should remain available');
  assert.ok(source.includes('value={countrySearch}'));
  assert.ok(source.includes('<select aria-label="Choose shopping country"'));
  assert.ok(source.includes('visibleMarketOptions.map'));
});

test('storefront keeps a visible ad placement connected to the consent-aware AdSense component', () => {
  assert.ok(source.includes('Advertisement</span>'));
  assert.ok(source.includes('<AdSenseBanner />'));
});

test('product cards retain real product images and a safe image fallback', () => {
  assert.ok(source.includes('src={p.image_url||FALLBACK}'));
  assert.ok(source.includes('onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src=FALLBACK;}}'));
});
