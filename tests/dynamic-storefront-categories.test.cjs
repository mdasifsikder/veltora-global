const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../app/page.js'), 'utf8');
const catalogRoute = fs.readFileSync(path.join(__dirname, '../app/api/storefront-products/route.js'), 'utf8');

test('storefront categories are discovered from real catalog and network product data', () => {
  assert.match(source, /const dynamicCategories=useMemo\(\(\)=>\{/);
  assert.match(source, /\[\.\.\.serverCategories,\.\.\.products\.map\(product=>product\.category\),\.\.\.networkProducts\.map\(product=>product\.category\)\]/);
  assert.ok(source.includes(".flatMap(value=>String(value||'').split(/[>/]"));
  assert.match(source, /categories\.add\(category\)/);
  assert.match(source, /\[products,networkProducts,serverCategories\]/);
});

test('hierarchical category paths expose their parent and child segments', () => {
  assert.ok(source.includes(".flatMap(value=>String(value||'').split(/[>/]"));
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

test('complete market category facets come from the server, not only the loaded product page', () => {
  assert.match(source, /setServerCategories\(Array\.isArray\(payload\.categories\)/);
  assert.match(catalogRoute, /get_verified_storefront_categories/);
});


test('server category state is declared inside the storefront state tuple', () => {
  assert.match(source, /\[loadingMore,setLoadingMore\]=useState\(false\),\[serverCategories,setServerCategories\]=useState\(\[\]\)/);
});
