'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const runtime = require('../lib/dynamic-agent-runtime.cjs');

test('CEO discovers an uncovered international localization capability', () => {
  const profiles = runtime.getUncoveredDynamicProfiles([
    { id: 'seo-agent', capabilities: ['technical_seo_audit', 'country_language_targeting'] },
    { id: 'product-quality-agent', capabilities: ['country_availability_audit'] }
  ]);
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].id, 'international-localization-agent');
});

test('CEO does not recreate an already registered dynamic specialist', () => {
  const profiles = runtime.getUncoveredDynamicProfiles([
    { id: 'international-localization-agent', capabilities: ['country_language_localization_research'] }
  ]);
  assert.equal(profiles.length, 0);
});

test('dynamic specialist runtime accepts registry roles and namespaced future dynamic roles only', () => {
  assert.equal(runtime.isDynamicAgentId('international-localization-agent'), true);
  assert.equal(runtime.isDynamicAgentId('dynamic-customer-insights-agent'), true);
  assert.equal(runtime.isDynamicAgentId('customer-insights-agent'), false);
  assert.equal(runtime.isDynamicAgentId('security-auditor'), false);
});

test('dynamic specialist prompt enforces evidence-only, no-external-action boundaries', () => {
  const messages = runtime.buildDynamicAgentMessages({
    id: 'international-localization-agent',
    display_name: 'International Market Localization Agent',
    description: 'Read-only global localization research.',
    capabilities: ['country_language_localization_research']
  }, 'Review country opportunities', { products: 12 });
  const prompt = messages.map(item => item.content).join('\n');
  assert.match(prompt, /never fabricate/i);
  assert.match(prompt, /Do not modify code/i);
  assert.match(prompt, /spend money/i);
});

test('dynamic localization fallback converts verified evidence into actionable findings', () => {
  const report = runtime.buildDynamicAgentFallback({
    id: 'international-localization-agent',
    display_name: 'International Market Localization Agent',
    capabilities: ['country_language_localization_research']
  }, 'Review global localization', {
    catalog: {
      total_returned: 53,
      published: 38,
      drafts: 15,
      published_category_counts: { 'Computer & Electronics > Computer SW': 38 },
      products_with_current_market_evidence: 38,
      current_market_evidence_rows: 9196,
      verified_country_count: 242
    },
    affiliate_networks: [{ network: 'cj', status: 'approved', enabled: true }],
    outbound_clicks_30d: 57,
    conversion_records_30d: 0
  });
  assert.match(report, /Category concentration/);
  assert.match(report, /9,196|9196/);
  assert.match(report, /242 verified country/);
  assert.match(report, /Attribution gap/);
  assert.match(report, /Currency-selector configuration was not part/);
});

test('worker routes registry roles and namespaced dynamic agent settings to the generic executor', () => {
  const route = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app', 'api', 'agent-run', 'route.js'), 'utf8');
  assert.match(route, /DYNAMIC_AGENT_PROFILES\.map\(profile=>profile\.id\)/);
  assert.match(route, /settings\.keys\(\)\]\.filter\(id=>\/\^dynamic-/);
  assert.match(route, /isDynamicAgentId\(agentId\)/);
  assert.match(route, /settings\.values\(\)\]\.filter\(item=>isDynamicAgentId\(item\.id\)\)/);
});
