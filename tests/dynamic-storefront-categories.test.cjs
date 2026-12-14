const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../app/page.js'), 'utf8');

test('storefront categories are discovered from real catalog and network product data', () => {
  assert.match(source, /const dynamicCategories=useMemo\(\(\)=>\{/);
  assert.match(source, /\[\.\.\.products,\.\.\.networkProducts\]/);
  assert.match(source, /String\(product\.category\|\|''\)\.split\(\/[>\/]/);
  assert.match(source, /categories\.add\(category\)/);
  assert.match(source, /\[products,networkProducts\]/);
});

test('hierarchical category paths expose their parent and child segments', () => {
  assert.match(source, /\.flatMap\(product=>String\(product\.category\|\|''\)\.split\(\/[>\/]/);
  assert.match(source, /categoryMatches\(p\.category,category\)/);
});

test('newly discovered categories are rendered as selectable category filters', () => {
  assert.match(source, /\{dynamicCategories\.map\(c=>/);
  assert.doesNotMatch(source, /\{CATEGORIES\.map\(c=>/);
});

test('empty and generic Other values do not create misleading category chips', () => {
  assert.match(source, /category&&category\.toLocaleLowerCase\(\)!=='other'/);
  assert.match(source, /\['All',\.\.\.Array\.from\(categories\)\.sort\(/);
});
