'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildProviderCategoryPath, nextCatalogOffset, classifyCjProductPage } = require('../lib/cj-catalog-state.cjs');

test('CJ parent and child categories form a dynamic hierarchical catalog path', () => {
  assert.equal(buildProviderCategoryPath('Computers','Software'), 'Computers > Software');
  assert.equal(buildProviderCategoryPath('Software','software'), 'Software');
  assert.equal(buildProviderCategoryPath('Other',''), 'Other');
  assert.equal(buildProviderCategoryPath('Home & Garden','Kitchen Appliances'), 'Home & Garden > Kitchen Appliances');
  assert.equal(buildProviderCategoryPath('Computer & Electronics  Computer SW',''), 'Computer & Electronics > Computer SW');
  assert.equal(buildProviderCategoryPath('Computers > Software','Utilities'), 'Computers > Software > Utilities');
});

test('catalog pagination advances across runs and resets only after the feed cycle is complete', () => {
  assert.equal(nextCatalogOffset({startOffset:1,pagesFetched:5,pageSize:100,totalCount:1250,truncated:true}),501);
  assert.equal(nextCatalogOffset({startOffset:501,pagesFetched:5,pageSize:100,totalCount:1250,truncated:true}),1001);
  assert.equal(nextCatalogOffset({startOffset:1001,pagesFetched:3,pageSize:100,totalCount:1250,truncated:false}),1);
  assert.equal(nextCatalogOffset({startOffset:1,pagesFetched:5,pageSize:100,totalCount:500,truncated:false}),1);
  assert.equal(nextCatalogOffset({startOffset:501,pagesFetched:5,pageSize:100,totalCount:0,truncated:true}),1001);
  assert.equal(nextCatalogOffset({startOffset:1,pagesFetched:1,recordsFetched:52,pageSize:100,totalCount:98,truncated:true}),53);
  assert.equal(nextCatalogOffset({startOffset:53,pagesFetched:1,recordsFetched:46,pageSize:100,totalCount:98,truncated:false}),1);
});

test('CJ empty page before reported total is a pagination gap, not a completed feed', () => {
  assert.deepEqual(classifyCjProductPage({ offset: 1, rowsReturned: 53, totalCount: 98, pageSize: 100 }), { reachedEnd: false, countMismatch: false });
  assert.deepEqual(classifyCjProductPage({ offset: 54, rowsReturned: 0, totalCount: 98, pageSize: 100 }), { reachedEnd: false, countMismatch: true });
  assert.deepEqual(classifyCjProductPage({ offset: 99, rowsReturned: 0, totalCount: 98, pageSize: 100 }), { reachedEnd: true, countMismatch: false });
  assert.deepEqual(classifyCjProductPage({ offset: 1, rowsReturned: 0, totalCount: 0, pageSize: 100 }), { reachedEnd: true, countMismatch: false });
});
