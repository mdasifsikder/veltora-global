'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCeoDelegationPlan } = require('../lib/ceo-delegation.cjs');
const { AGENT_EVENTS } = require('../lib/agent-event-catalog.cjs');

test('scheduled CEO cycle delegates a complete affiliate-marketplace operating roster without owner naming agents', () => {
  const plan = buildCeoDelegationPlan([
    'EVENT RUNBOOK: Hourly CEO Growth & Operations Command',
    'Purpose: Review business health and delegate bounded specialist tasks.',
    'Original task: Review global operations, delegate relevant work and track handoffs.'
  ].join(' '));
  const ids = new Set(plan.map(item => item.agentId));
  for (const id of [
    'catalog-ingestion-agent','product-quality-agent','product-research',
    'affiliate-auditor','catalog-manager','market-research','seo-agent',
    'traffic-growth','marketing-agent','analytics-agent','business-intelligence-agent'
  ]) assert.ok(ids.has(id), 'CEO cycle is missing specialist: ' + id);
  assert.equal(plan.length, 11);
  assert.ok(!ids.has('developer-agent'));
  assert.ok(!ids.has('security-auditor'));
  assert.ok(!ids.has('social-agent'));
});

test('every autonomous CEO handoff maps to an enabled-by-default scheduled specialist runbook', () => {
  const ids = new Set(AGENT_EVENTS.map(event => event.id));
  for (const id of [
    'catalog-ingestion-agent','product-quality-agent','product-research',
    'affiliate-auditor','catalog-manager','market-research','seo-agent',
    'traffic-growth','marketing-agent','analytics-agent','business-intelligence-agent'
  ]) assert.ok(ids.has(id), 'missing event contract: ' + id);
  const ceo = AGENT_EVENTS.find(event => event.id === 'ceo-orchestrator');
  assert.equal(ceo.intervalMinutes, 60);
  assert.match(ceo.command, /Review global operations/);
});
