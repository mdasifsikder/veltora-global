const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildAvailableCategories } = require('../lib/catalog-categories.cjs');

const source = fs.readFileSync(path.join(__dirname, '../components/StorefrontClient.js'), 'utf8');

test('storefront category facets are based on verified market categories and actual catalog products', () => {
  assert.match(source, /api\/storefront-categories\?country=/);
  assert.match(source, /buildAvailableCategories\(verifiedCategories,products\)/);
  assert.match(source, /\{dynamicCategories\.map\(c=>/);
});

test('only real populated leaf categories are shown, not empty defaults or parent duplicates', () => {
  const categories = buildAvailableCategories(
    [
      { category_path: 'Computer & Electronics', product_count: 38 },
      { category_path: 'Computer & Electronics > Computer SW', product_count: 38 },
      { category_path: 'Other', product_count: 0 },
      { category_path: '', product_count: 0 }
    ],
    [{ category: 'Computer & Electronics > Computer SW' }]
  );
  assert.deepEqual(categories, ['All', 'Computer & Electronics > Computer SW']);
});

test('unverified network search candidates do not create storefront category chips', () => {
  const categories = buildAvailableCategories([], [{ category: 'Computer & Electronics > Computer SW' }]);
  assert.deepEqual(categories, ['All', 'Computer & Electronics > Computer SW']);
  assert.doesNotMatch(source, /buildAvailableCategories\([^)]*networkProducts/);
});

test('an empty catalog shows no invented categories', () => {
  assert.deepEqual(buildAvailableCategories([], []), ['All']);
});
