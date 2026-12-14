'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const api = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
const page = fs.readFileSync(path.join(root, 'app/admin/page.js'), 'utf8');

test('Admin product catalog supports bounded page reads with an exact total', () => {
  assert.ok(api.includes("if (type === 'products')"));
  assert.ok(api.includes(".range(from, from + pageSize - 1)"));
  assert.ok(api.includes("Math.min(100,"));
  assert.ok(api.includes("count: 'exact'"));
});

test('Admin UI loads product pages on demand rather than rendering every product at once', () => {
  assert.ok(page.includes("loadProductsPage=async(page=1,append=false,query=productSearch)"));
  assert.ok(page.includes("type=products&page="));
  assert.ok(page.includes("setData(current=>({...current,products:append?"));
  assert.ok(page.includes("onClick={loadMoreProducts}"));
  assert.ok(page.includes("productsTotal"));
});

test('Admin product search uses the indexed full-text catalog and keeps pagination', () => {
  assert.ok(api.includes("textSearch('search_vector', query"));
  assert.ok(page.includes("Search all products by name, category or details"));
  assert.ok(page.includes("loadProductsPage(1,false,productSearch)"));
  assert.ok(page.includes("loadProductsPage(productsPage+1,true,productSearch)"));
});

test('Admin supports a dynamic category catalog and new category creation', () => {
  assert.ok(api.includes("if (type === 'categories')"));
  assert.ok(api.includes("if (type === 'category')"));
  assert.ok(page.includes("Manage categories"));
  assert.ok(page.includes("const saveCategory=async e=>"));
  assert.ok(page.includes("categories.map(item=>item.name)"));
});
