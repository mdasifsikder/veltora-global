'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '..', 'app', 'api', 'agent-run', 'route.js'), 'utf8');
const events = fs.readFileSync(path.join(__dirname, '..', 'lib', 'agent-event-catalog.cjs'), 'utf8');

test('every enabled agent in the production roster has a concrete worker handler', () => {
  const enabled = [
    'affiliate-auditor','analytics-agent','business-intelligence-agent','catalog-ingestion-agent','catalog-manager',
    'ceo-orchestrator','consumer-psychology-agent','content-agent','market-research',
    'marketing-agent','traffic-growth','product-quality-agent','product-research','seo-agent'
  ];
  const missing = enabled.filter(id => !route.includes("agentId==='" + id + "'"));
  assert.deepEqual(missing, []);
});

test('social, developer and security actions remain explicitly gated when not connected or approved', () => {
  assert.match(route, /if\(!control\|\|!control\.enabled\|\|control\.integration_status!=='ready'\)/);
  assert.match(route, /if\(agentId==='social-agent'\)/);
  assert.match(route, /agentId==='security-auditor'/);
  assert.match(route, /approval_required|needs_approval/);
});

test('Marketing and Consumer Psychology try configured free inference before optional paid Gemini', () => {
  assert.match(route, /generateTextWithFreeFallback/);
  assert.match(route, /ALLOW_PAID_AI === 'true' \? process\.env\.GEMINI_API_KEY/);
  assert.match(route, /Free AI \('/);
  assert.match(route, /No free AI provider credential is configured; paid AI is disabled/);
  assert.match(route, /7-day execution sequence/);
  assert.match(route, /search-intent clusters/);
  assert.match(route, /Google Analytics and Search Console read-only evidence/);
  assert.match(route, /ethical consumer-insight/);
});

test('Analytics reports a rolling seven-day click window and does not equate affiliate clicks with visitors', () => {
  assert.match(route, /\.gte\('clicked_at',since\)/);
  assert.match(route, /Recorded outbound affiliate clicks in the last 7 days/);
  assert.match(route, /Google analytics source/);
  assert.match(route, /GA4 sessions\/users\/engagement by channel and landing page/);
  assert.match(route, /do not equate any one of them with sales or commissions/);
});

test('SEO Agent returns prioritized product-level recommendations without silently changing pages', () => {
  assert.match(route, /PRIORITIZED ON-PAGE SEO FIX QUEUE/);
  assert.match(route, /High-impression queries with zero clicks/);
  assert.match(route, /Search Console evidence/);
  assert.match(route, /No metadata, product, publishing or site settings were changed/);
});

test('Affiliate Auditor checks all critical evidence dimensions without self-clicking links', () => {
  for (const check of [
    'unapproved_network','unapproved_advertiser_program','invalid_https_tracking_url',
    'missing_or_stale_link_verification','missing_current_market_evidence','missing_disclosure'
  ]) assert.ok(route.includes(check), 'missing affiliate audit dimension: ' + check);
  assert.match(route, /No affiliate links were clicked, no external destination was fetched/);
});

test('Catalog Manager reports catalog integrity, not only row counts', () => {
  assert.match(route, /CATALOG INTEGRITY REPORT/);
  assert.match(route, /short_description/);
  assert.match(route, /missing_https_image/);
  assert.match(route, /classifyDuplicateTitleGroups/);
  assert.match(route, /possible_duplicate/);
  assert.match(route, /distinct_platform_variants/);
});

test('Product Research reports joined advertisers from the approved partner registry', () => {
  assert.match(route, /affiliate_partners/);
  assert.match(route, /joinedAdvertiserCount/);
  assert.match(route, /verified_by_catalog_ingestion_agent/);
  assert.match(route, /maintained_by_catalog_ingestion_agent/);
});

test('Analytics Agent labels GA4 and Search Console data with the source-reported date ranges', () => {
  assert.match(route, /describeAnalyticsRange/);
  assert.match(route, /describeAnalyticsRange\(ga4Range\)/);
  assert.match(route, /describeAnalyticsRange\(searchConsoleRange\)/);
  assert.doesNotMatch(route, /last 7 completed days/);
});

test('Market Research is constrained to the connected CJ network', () => {
  assert.match(route, /CJ-ONLY LIVE OFFICIAL PUBLISHER SOURCES/);
  assert.match(route, /const officialPrograms=\[\s*\{name:'CJ Affiliate'/);
  assert.doesNotMatch(route, /name:'Awin'|name:'impact\.com'|name:'Rakuten Advertising'/);
});

test('recurring and on-demand agents preserve separate scheduling responsibilities', () => {
  assert.match(events, /'on_demand'/);
  assert.match(events, /'catalog-ingestion-agent'.*'scheduled',240/);
  assert.match(events, /'product-quality-agent'.*'scheduled',60/);
  assert.match(events, /Hourly CEO Growth & Operations Command/);
  assert.ok(events.includes("make('ceo-orchestrator','Hourly CEO Growth & Operations Command','scheduled',60"));
  assert.ok(events.includes("make('traffic-growth','Continuous Organic Traffic Acquisition','scheduled',360"));
  assert.match(route, /agentId==='traffic-growth'/);
  assert.match(route, /SPECIALIST WORK QUEUE/);
  assert.match(route, /launch paid ads or spend money/);
});

test('catalog ingestion and Product Quality remain separate and the publication gate is not weakened', () => {
  assert.match(route, /CJ automatic sync/);
  assert.match(events, /Product Quality Agent evaluates every draft independently/);
  assert.match(route, /hasCurrentMarketEvidence/);
  assert.match(route, /hasApprovedAdvertiserProgram/);
  assert.match(route, /No verification timestamp, market evidence, product fact or affiliate approval was fabricated/);
});


test('successful CJ ingestion immediately queues strict Product Quality validation', () => {
  assert.match(route, /Post-ingestion product quality and auto-publication check/);
  assert.match(route, /agent_name:'product-quality-agent',status:'queued'/);
  assert.match(route, /\['synced','refreshed','no_valid_products_imported'\]/);
});

test('Product Quality reports final published and held counts after both publish and unpublish actions', () => {
  assert.match(route, /Previously published but unpublished after failing a gate/);
  assert.match(route, /Total published after checks/);
  assert.match(route, /Total drafts held after checks/);
  assert.match(route, /const totalDraftsAfterChecks=products\.length-totalPublishedAfterChecks/);
});
