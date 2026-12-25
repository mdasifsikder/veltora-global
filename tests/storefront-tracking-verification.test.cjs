'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261210071933_require_verified_tracking_links.sql'), 'utf8');
const detailPage = fs.readFileSync(path.join(root, 'app/product/[id]/page.js'), 'utf8');

test('public storefront RPC requires a verified, non-future network tracking URL distinct from merchant destination', () => {
  for (const required of [
    "p.affiliate_url ~* '^https://'",
    'p.link_verified_at IS NOT NULL',
    'p.link_verified_at <= now()',
    'p.affiliate_url <> m.merchant_destination_url',
    "m.availability_status = 'available'",
    "m.verified_at >= now() - interval '30 days'",
    "TO anon, authenticated, service_role"
  ]) assert.ok(migration.includes(required), 'missing storefront gate: ' + required);
});

test('product detail page rejects missing, future-dated, non-HTTPS, or merchant-only tracking links', () => {
  assert.match(detailPage, /affiliate_url,link_verified_at/);
  assert.match(detailPage, /resolveVerifiedLinkTimestamp\(product, product\.affiliate_url\)/);
  assert.match(detailPage, /!verifiedLinkAt/);
  assert.match(detailPage, /trackingDestination\.protocol !== "https:"/);
  assert.match(detailPage, /trackingDestination\.href === merchantDestination\.href/);
});
