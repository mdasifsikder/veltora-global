'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const gate = require('../lib/product-publication-gate.cjs');

const now = Date.parse('2026-12-09T19:00:00.000Z');
const currentMarket = {
  country_code: 'US',
  availability_status: 'available',
  merchant_destination_url: 'https://merchant.example/product',
  evidence_url: 'https://merchant.example/shipping',
  evidence_type: 'merchant_terms',
  verified_at: new Date(now - 60_000).toISOString(),
  expires_at: new Date(now + 86_400_000).toISOString()
};

test('link verification is retained only for the exact unchanged affiliate URL', () => {
  const existing = {
    affiliate_url: 'https://tracking.example/click?id=123',
    link_verified_at: new Date(now - 60_000).toISOString()
  };
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, existing.affiliate_url), existing.link_verified_at);
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, 'https://tracking.example/click?id=456'), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp(null, existing.affiliate_url), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp({ ...existing, link_verified_at: null }, existing.affiliate_url), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, existing.affiliate_url, now + 31 * 86400000), null);
  assert.equal(gate.resolveVerifiedLinkTimestamp(existing, existing.affiliate_url, now - 120_000), null);
});

test('publication requires current country-specific merchant evidence', () => {
  assert.equal(gate.hasCurrentMarketEvidence([currentMarket], now), true);
  assert.equal(gate.hasCurrentMarketEvidence([], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, evidence_url: '' }], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, evidence_type: 'unknown' }], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, verified_at: new Date(now - 31 * 86400000).toISOString() }], now), false);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...currentMarket, expires_at: new Date(now - 1).toISOString() }], now), false);
});

test('generic CJ API documentation is not accepted as proof of country-specific serviceability', () => {
  const generic = {
    ...currentMarket,
    evidence_type: 'network_api',
    evidence_url: 'https://docs.cj.com/docs/productfeed-api-search-query',
    delivery_note: 'CJ Product Feed API returned this exact product for its joined advertiser with serviceableAreas=US.'
  };
  assert.equal(gate.hasCurrentMarketEvidence([generic], now), false);
  const exact = {
    ...generic,
    delivery_note: 'CJ Product Feed API exact-product response: advertiser_id=123; product_id=456; serviceableAreas=US. This confirms service-area eligibility only.'
  };
  assert.equal(gate.hasCurrentMarketEvidence([exact], now), true);
  assert.equal(gate.hasCurrentMarketEvidence([{ ...exact, delivery_note: exact.delivery_note.replace('serviceableAreas=US', 'serviceableAreas=BD') }], now), false);
});

test('admin publication route does not trust a browser-supplied link verification timestamp', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/admin/route.js'), 'utf8');
  assert.match(source, /resolveVerifiedLinkTimestamp\(existingProduct, affiliateUrl\)/);
  assert.match(source, /hasCurrentMarketEvidence\(marketRows\)/);
  assert.doesNotMatch(source, /link_verified_at:\s*p\.link_verified_at/);
});

test('publication requires a separately approved advertiser programme, not just an approved publisher network', () => {
  const product = { partner_name: 'Abelssoft Int', affiliate_network: 'CJ Affiliate' };
  const networkAccounts = [{ id: 'cj-account', network_key: 'cj', status: 'approved', enabled: true }];
  const approvedPartner = [{ name: 'Abelssoft Int', source_type: 'network', network_account_id: 'cj-account', active: true, program_status: 'approved' }];
  assert.equal(gate.hasApprovedAdvertiserProgram(approvedPartner, product, networkAccounts), true);
  assert.equal(gate.hasApprovedAdvertiserProgram([], product, networkAccounts), false);
  assert.equal(gate.hasApprovedAdvertiserProgram([{ ...approvedPartner[0], program_status: 'applied' }], product, networkAccounts), false);
  assert.equal(gate.hasApprovedAdvertiserProgram([{ ...approvedPartner[0], active: false }], product, networkAccounts), false);
  assert.equal(gate.hasApprovedAdvertiserProgram(approvedPartner, product, [{ ...networkAccounts[0], enabled: false }]), false);
  assert.equal(gate.hasApprovedAdvertiserProgram(approvedPartner, product, [{ ...networkAccounts[0], network_key: 'awin' }]), false);
  assert.equal(gate.hasApprovedAdvertiserProgram([{ name: 'Abelssoft Int', source_type: 'network', network_account_id: null, active: true, program_status: 'approved' }], product, networkAccounts), false);
  assert.equal(gate.hasApprovedAdvertiserProgram([{ name: 'Direct seller', source_type: 'direct', network_account_id: null, active: true, program_status: 'approved' }], { partner_name: 'Direct seller' }, []), true);
});

test('both manual and automated publication routes enforce advertiser-level approval', () => {
  const root = path.join(__dirname, '..');
  const admin = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
  const worker = fs.readFileSync(path.join(root, 'app/api/agent-run/route.js'), 'utf8');
  assert.match(admin, /hasApprovedAdvertiserProgram\(approvedPartners/);
  assert.match(worker, /hasApprovedAdvertiserProgram\(partners,p,networks\)/);
});

test('public product detail, affiliate redirect, sitemap and SQL catalog all require advertiser approval', () => {
  const root = path.join(__dirname, '..');
  const productPage = fs.readFileSync(path.join(root, 'app/product/[id]/page.js'), 'utf8');
  const redirect = fs.readFileSync(path.join(root, 'app/go/[id]/route.js'), 'utf8');
  const sitemap = fs.readFileSync(path.join(root, 'app/sitemap.js'), 'utf8');
  const migration = fs.readFileSync(path.join(root, 'supabase/pending-migrations/20261220110000_require_approved_advertiser_program.sql'), 'utf8');
  assert.match(productPage, /hasApprovedAdvertiserProgram\(approvedPartners, product, networkAccounts\)/);
  assert.match(redirect, /hasApprovedAdvertiserProgram\(approvedPartners, product, networkAccounts\)/);
  assert.match(sitemap, /hasApprovedAdvertiserProgram\(approvedPartners, product, networkAccounts\)/);
  assert.equal((migration.match(/has_approved_advertiser_program\(p\.partner_name, p\.affiliate_network\)/g) || []).length, 4);
  assert.match(migration, /get_verified_storefront_products_page\([\\s\\S]*p_category text DEFAULT NULL,[\\s\\S]*p_before_created_at timestamptz DEFAULT NULL,[\\s\\S]*p_before_id uuid DEFAULT NULL,[\\s\\S]*p_limit integer DEFAULT 48/);
  assert.match(migration, /get_verified_storefront_products_page\(text, text, text, timestamptz, uuid, integer\)[\\s\\S]*TO service_role/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.has_approved_advertiser_program[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.has_approved_advertiser_program[\s\S]*TO service_role/i);
});
