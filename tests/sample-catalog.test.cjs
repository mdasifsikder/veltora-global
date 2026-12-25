'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

test('public storefront never imports or returns fabricated sample products',()=>{
 const route=fs.readFileSync(path.join(__dirname,'../app/api/storefront-products/route.js'),'utf8');
 const page=fs.readFileSync(path.join(__dirname,'../components/StorefrontClient.js'),'utf8');
 assert.doesNotMatch(route,/getSampleCatalog|sample_mode/);
 assert.match(route,/No verified affiliate offers are available for this country yet/);
 assert.match(route,/The verified product database is temporarily unreachable/);
 assert.doesNotMatch(page,/SAMPLE PREVIEW|sample_only/);
 assert.match(page,/No sample products are shown/);
});

test('empty or unavailable product catalog returns no fake purchasable offers',()=>{
 const route=fs.readFileSync(path.join(__dirname,'../app/api/storefront-products/route.js'),'utf8');
 assert.match(route,/products:\s*\[\]/);
 assert.match(route,/catalog_degraded:\s*true/);
 assert.doesNotMatch(route,/Buy Now/);
 assert.match(route,/checkout_url: null/);
});
