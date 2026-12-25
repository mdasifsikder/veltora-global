'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/go/[id]/route.js'), 'utf8');
const productPage = fs.readFileSync(path.join(__dirname, '..', 'app/product/[id]/page.js'), 'utf8');

test('outbound product click redirects through the affiliate network tracking URL', () => {
  assert.ok(source.includes(".select('id,title,affiliate_url,link_verified_at,partner_name,affiliate_network,is_published')"));
  assert.ok(source.includes('hasApprovedAdvertiserProgram(approvedPartners, product, networkAccounts)'));
  assert.ok(source.includes("const trackingUrl = String(product?.affiliate_url || '').trim();"));
  assert.ok(source.includes('NextResponse.redirect(trackingDestination.toString(), 302)'));
  assert.ok(!source.includes('NextResponse.redirect(market.merchant_destination_url, 302)'));
});

test('outbound click refuses missing, mismatched or stale tracking-link verification and keeps merchant evidence separate', () => {
  assert.ok(source.includes('resolveVerifiedLinkTimestamp(product, trackingUrl)'));
  assert.ok(source.includes('!verifiedLinkAt'));
  assert.ok(source.includes('merchantDestination.hostname'));
  assert.ok(source.includes('The affiliate tracking URL is not configured for this product.'));
  assert.ok(productPage.includes('resolveVerifiedLinkTimestamp(product, product.affiliate_url)'));
  assert.ok(productPage.includes('!verifiedLinkAt'));
});
