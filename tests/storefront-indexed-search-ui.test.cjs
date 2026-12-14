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
  assert.ok(match[1].split(/\\s+/).length >= 240, 'full country and territory list should remain available');
  assert.match(source, /value=\{countrySearch\}/);
  assert.match(source, /<select aria-label="Choose shopping country"/);
  assert.match(source, /visibleMarketOptions\\.map/);
});

test('storefront keeps a visible ad placement connected to the consent-aware AdSense component', () => {
  assert.match(source, /Advertisement<\\/span>/);
  assert.match(source, /<AdSenseBanner \\/>/);
});

test('product cards retain real product images and a safe image fallback', () => {
  assert.match(source, /src=\{p\\.image_url\\|\\|FALLBACK\}/);
  assert.match(source, /onError=\{e=>\{e\\.currentTarget\\.onerror=null;e\\.currentTarget\\.src=FALLBACK/);
});
