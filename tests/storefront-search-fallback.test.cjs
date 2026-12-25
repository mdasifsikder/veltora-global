const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const page = fs.readFileSync('components/StorefrontClient.js', 'utf8');

test('indexed search errors retain local filtering instead of forcing empty results', () => {
  assert.match(page, /setServerSearchResults\(null\);setServerSearchTerm\(marketCountry\+'\|'\+term\)/);
  assert.match(page, /if\(serverSearchTerm===marketCountry\+'\|'\+term\)\{setServerSearchLoading\(false\);return;\}/);
});

test('successful indexed search results are not filtered again by substring', () => {
  assert.ok(page.includes("q.length>=2&&serverSearchTerm===marketCountry+'|'+query.trim()&&Array.isArray(serverSearchResults)"));
});
