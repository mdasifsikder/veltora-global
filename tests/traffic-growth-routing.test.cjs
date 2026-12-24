'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveAgentId } = require('../lib/agent-routing.cjs');
const { AGENT_EVENTS } = require('../lib/agent-event-catalog.cjs');

test('explicit traffic acquisition requests route to the dedicated agent', () => {
  const configured = new Set(['traffic-growth', 'marketing-agent', 'ceo-orchestrator']);
  assert.equal(resolveAgentId('ceo-orchestrator', 'Create the traffic-growth agent for qualified site traffic', { configuredAgentIds: configured }), 'traffic-growth');
  assert.equal(resolveAgentId('ceo-orchestrator', 'Run organic traffic acquisition for the website', { configuredAgentIds: configured }), 'traffic-growth');
  assert.equal(resolveAgentId('ceo-orchestrator', 'Bring more visitors and traffic to the site', { configuredAgentIds: configured }), 'traffic-growth');
  assert.equal(resolveAgentId('ceo-orchestrator', 'Create a social marketing campaign', { configuredAgentIds: configured }), 'marketing-agent');
});

test('traffic growth agent has a six-hour recurring schedule and specialist handoff role', () => {
  const event = AGENT_EVENTS.find(item => item.id === 'traffic-growth');
  assert.ok(event);
  assert.equal(event.trigger, 'scheduled');
  assert.equal(event.intervalMinutes, 360);
  assert.match(event.command, /Never publish or spend money/);
});
