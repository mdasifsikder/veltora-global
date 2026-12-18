'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {getSampleCatalog}=require('../lib/sample-catalog.cjs');
const fs=require('node:fs');
const path=require('node:path');
test('sample catalog includes the five requested preview categories',()=>{const products=getSampleCatalog();assert.equal(products.length,8);assert.deepEqual(products.map(p=>p.category),['Tech Gadgets','Tech Gadgets','Fashion','Luxury Watches','Home & Lifestyle','Home & Lifestyle','Software & AI','Software & AI']);});
test('sample catalog never contains a purchasable affiliate offer',()=>{for(const p of getSampleCatalog()){assert.equal(p.sample_only,true);assert.equal(p.market_price,null);assert.equal(p.market_currency,null);assert.equal(p.affiliate_url,undefined);assert.equal(p.checkout_url,undefined);assert.match(p.market_delivery_note,/not verified/i);}});
test('storefront route falls back to sample previews without changing database products',()=>{const route=fs.readFileSync(path.join(__dirname,'../app/api/storefront-products/route.js'),'utf8');const page=fs.readFileSync(path.join(__dirname,'../app/page.js'),'utf8');assert.match(route,/getSampleCatalog\(\)/);assert.match(route,/sample_mode: true/);assert.match(page,/p\.sample_only\?\<button type="button" disabled/);assert.match(page,/SAMPLE PREVIEW · NOT FOR SALE/);});

test('storefront route returns sample previews on Supabase RPC and initialization failures',()=>{const route=fs.readFileSync(path.join(__dirname,'../app/api/storefront-products/route.js'),'utf8');assert.match(route,/catalog_degraded: true/);assert.match(route,/Live product data is temporarily unavailable/);assert.match(route,/Product data could not be reached/);});
