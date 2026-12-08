'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  assertAdapterContract, validateProgram, validateProduct,
  publicationDecision, validateConversion
} = require('../lib/affiliate-network-contract.cjs');

test('adapter contract rejects incomplete providers', () => {
  assert.equal(assertAdapterContract({ key:'cj', displayName:'CJ' }).valid, false);
});
test('adapter contract accepts complete provider capabilities', () => {
  const adapter = { key:'cj', displayName:'CJ Affiliate', capabilities:{productsContainTrackingLinks:true},
    testConnection(){}, listPrograms(){}, listProducts(){}, listConversions(){} };
  assert.equal(assertAdapterContract(adapter).valid, true);
});
test('program state and URLs must be normalized and HTTPS', () => {
  assert.equal(validateProgram({externalId:'123',name:'Brand',status:'approved',url:'https://brand.example'}).valid, true);
  assert.equal(validateProgram({externalId:'123',name:'Brand',status:'active',url:'http://brand.example'}).valid, false);
});
test('product cannot pass with a missing or non-HTTPS tracking URL', () => {
  assert.equal(validateProduct({externalId:'p1',programExternalId:'a1',title:'Item',trackingUrl:'http://bad.example'}).valid, false);
});
test('publication requires approved publisher and program plus image, tracking, content and performance evidence', () => {
  const input = {accountStatus:'approved',credentialsStatus:'connected',programStatus:'approved',
    product:{externalId:'p1',programExternalId:'a1',title:'Item',description:'A'.repeat(100),trackingUrl:'https://track.example/x',imageUrl:'https://img.example/x.jpg',price:25},
    performanceEvidence:{epc:1.2}};
  assert.equal(publicationDecision(input).publish, true);
  assert.equal(publicationDecision({...input,programStatus:'pending'}).publish, false);
  assert.equal(publicationDecision({...input,performanceEvidence:{}}).publish, false);
});
test('conversion imports require provider id, normalized status and real currency', () => {
  assert.equal(validateConversion({externalId:'order-1',status:'approved',commissionAmount:2.5,currency:'USD'}).valid, true);
  assert.equal(validateConversion({externalId:'',status:'paid',commissionAmount:-1,currency:'US'}).valid, false);
  assert.equal(validateConversion({externalId:'corr-1',status:'approved',commissionAmount:-1,currency:'USD',correction:true}).valid, true);
});
