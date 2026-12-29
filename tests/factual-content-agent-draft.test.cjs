'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildFactualContentDraft } = require('../lib/factual-content-agent-draft.cjs');

test('Content Agent drafts only from complete published product facts', () => {
  const result = buildFactualContentDraft([
    {
      id: 'cj-101',
      title: 'Example Utility',
      description: 'A provider-described utility with source-backed details for the product listing.',
      category: 'Computer & Electronics > Computer SW',
      partner_name: 'Approved CJ Merchant',
      affiliate_url: 'https://publisher.example/click/101'
    },
    {
      id: 'draft-102',
      title: 'Incomplete Product',
      description: 'Too short',
      category: 'Software',
      partner_name: 'Merchant',
      affiliate_url: 'https://publisher.example/click/102'
    }
  ]);

  assert.equal(result.reviewed, 2);
  assert.equal(result.eligible, 1);
  assert.equal(result.drafted, 1);
  assert.match(result.text, /Example Utility/);
  assert.match(result.text, /seller-provided description/);
  assert.match(result.text, /No ratings, reviews, discount, performance, stock, shipping/);
  assert.doesNotMatch(result.text, /Incomplete Product/);
});

test('Content Agent never drafts from a non-HTTPS or missing affiliate destination', () => {
  const result = buildFactualContentDraft([{
    id: 'cj-201',
    title: 'Example Product',
    description: 'A sufficiently detailed source description for a provider product listing.',
    category: 'Software',
    partner_name: 'Merchant',
    affiliate_url: 'http://publisher.example/click/201'
  }]);

  assert.equal(result.drafted, 0);
  assert.equal(result.status, 'no_eligible_products');
});

test('Content Agent caps a batch and reports skipped items', () => {
  const products = Array.from({ length: 10 }, (_, index) => ({
    id: 'cj-' + index,
    title: 'Product ' + index,
    description: 'Provider-supplied product description with sufficient detail for a factual draft.',
    category: 'Software',
    partner_name: 'Merchant',
    affiliate_url: 'https://publisher.example/click/' + index
  }));
  const result = buildFactualContentDraft(products, { limit: 4 });

  assert.equal(result.reviewed, 10);
  assert.equal(result.eligible, 10);
  assert.equal(result.drafted, 4);
  assert.equal(result.skipped, 6);
});
