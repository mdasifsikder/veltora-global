const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCeoDelegationPlan } = require('../lib/ceo-delegation.cjs');

test('product work delegates the complete catalog-to-publication chain', () => {
  const plan = buildCeoDelegationPlan('Repair product catalog and country availability');
  assert.deepEqual(plan.map(item => item.agentId), ['catalog-ingestion-agent','product-quality-agent','product-research','affiliate-auditor','catalog-manager']);
});

test('delegates SEO and growth work to marketing, SEO and analytics specialists', () => {
  const plan = buildCeoDelegationPlan('Improve SEO and organic traffic growth');
  assert.deepEqual(plan.map(item => item.agentId), ['marketing-agent','seo-agent','analytics-agent']);
});

test('delegates affiliate partner discovery to market research', () => {
  const plan = buildCeoDelegationPlan('Find new affiliate advertisers and brand partners');
  assert.deepEqual(plan.map(item => item.agentId), ['market-research']);
});

test('does not fan out vague or unrelated CEO commands', () => {
  assert.deepEqual(buildCeoDelegationPlan('Please do the needful'), []);
});

test('deduplicates specialist assignments and caps fan-out', () => {
  const plan = buildCeoDelegationPlan('Product catalog, SEO traffic, affiliate network partner research');
  assert.equal(plan.length, 9);
  assert.equal(new Set(plan.map(item => item.agentId)).size, plan.length);
});

test('daily CEO operations command delegates the full catalog chain plus growth and partner review', () => {
  const plan = buildCeoDelegationPlan('CEO operations review: inspect product catalog, partner approvals, marketing, SEO, organic traffic, clicks, conversions, funnel and blockers.');
  assert.deepEqual(plan.map(item => item.agentId), ['catalog-ingestion-agent','product-quality-agent','product-research','affiliate-auditor','catalog-manager','marketing-agent','seo-agent','analytics-agent','market-research']);
});
