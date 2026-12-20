const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCeoDelegationPlan } = require('../lib/ceo-delegation.cjs');

test('delegates product and country-market work to product research and link audit', () => {
  const plan = buildCeoDelegationPlan('Audit product catalog and country availability');
  assert.deepEqual(plan.map(item => item.agentId), ['product-research','affiliate-auditor']);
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
  assert.equal(plan.length, 5);
  assert.equal(new Set(plan.map(item => item.agentId)).size, plan.length);
});

test('daily CEO operations command delegates product, marketing, SEO and analytics work', () => {
  const plan = buildCeoDelegationPlan(
    'CEO operations review: inspect product catalog, partner approvals, marketing, SEO, organic traffic, clicks, conversions, funnel and blockers.'
  );
  assert.deepEqual(plan.map(item => item.agentId), [
    'product-research',
    'affiliate-auditor',
    'marketing-agent',
    'seo-agent',
    'analytics-agent'
  ]);
});
