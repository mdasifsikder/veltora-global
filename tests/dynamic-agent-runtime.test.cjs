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

test('dynamic specialist runtime accepts only the registered dynamic role', () => {
  assert.equal(runtime.isDynamicAgentId('international-localization-agent'), true);
  assert.equal(runtime.isDynamicAgentId('dynamic-arbitrary-code-agent'), false);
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
