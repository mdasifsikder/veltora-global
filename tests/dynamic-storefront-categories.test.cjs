const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../components/StorefrontClient.js'), 'utf8');

test('storefront categories include verified country-wide facets and live product data', () => {
  assert.match(source, /const dynamicCategories=useMemo\(\(\)=>\{/);
  assert.match(source, /api\/storefront-categories\?country=/);
  assert.match(source, /verifiedCategories\.map\(item=>String\(item\.category_path/);
  assert.match(source, /\.\.\.products,\.\.\.networkProducts/);
  assert.match(source, /String\(product\.category\|\|''\)\.trim\(\)/);
  assert.match(source, /categories\.add\(category\)/);
  assert.match(source, /\[products,networkProducts,verifiedCategories\]/);
});

test('newly discovered categories are rendered as selectable category filters', () => {
  assert.match(source, /\{dynamicCategories\.map\(c=>/);
  assert.doesNotMatch(source, /\{CATEGORIES\.map\(c=>/);
});

test('empty and generic Other values do not create misleading category chips', () => {
  assert.match(source, /category&&category\.toLocaleLowerCase\(\)!=='other'/);
  assert.match(source, /\['All',\.\.\.Array\.from\(categories\)\.sort\(/);
});
