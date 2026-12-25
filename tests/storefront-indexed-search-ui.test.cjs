'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'components/StorefrontClient.js'), 'utf8');

test('storefront calls indexed server search only after local catalog has no match', () => {
  assert.ok(source.includes('serverSearchLoading'));
  assert.ok(source.includes('filtered.length>0'));
  assert.ok(source.includes("fetch('/api/smart-search'"));
  assert.ok(source.includes('},180);'));
});

test('server search responses are scoped to the current query and preserve current results', () => {
  assert.ok(source.includes("serverSearchTerm===marketCountry+'|'+query.trim()"));
  assert.ok(source.includes("filtered.length>0&&serverSearchTerm!==marketCountry+'|'+term"));
  assert.ok(source.includes("setServerSearchTerm(marketCountry+'|'+term)"));
  assert.ok(source.includes('new AbortController()'));
  assert.ok(source.includes('controller.abort()'));
});

test('partner network search waits for indexed local search to finish', () => {
  assert.ok(source.includes('serverSearchLoading||'));
  assert.ok(source.includes("serverSearchTerm!==marketCountry+'|'+term"));
});
