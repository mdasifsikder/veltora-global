const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { AGENT_EVENTS, buildAgentEventCommand } = require('../lib/agent-event-catalog.cjs');

test('every configured agent has one explicit event contract', () => {
  const ids = AGENT_EVENTS.map(event => event.id);
  assert.equal(ids.length, 13);
  assert.equal(new Set(ids).size, ids.length);
  for (const event of AGENT_EVENTS) {
    for (const field of ['title', 'purpose', 'inputs', 'outputs', 'success', 'failure', 'safeguards', 'handoff']) {
      assert.ok(String(event[field] || '').trim(), event.id + ' is missing ' + field);
    }
    assert.ok(['scheduled', 'on_demand'].includes(event.trigger), event.id + ' has an invalid trigger');
  }
});

test('recurring and on-demand event cadence matches the intended operating model', () => {
  const byId = new Map(AGENT_EVENTS.map(event => [event.id, event]));
  assert.equal(byId.get('catalog-ingestion-agent').intervalMinutes, 240);
  assert.equal(byId.get('product-quality-agent').intervalMinutes, 60);
  assert.equal(byId.get('product-research').intervalMinutes, 1440);
  assert.equal(byId.get('market-research').intervalMinutes, 10080);
  for (const id of ['content-agent', 'consumer-psychology-agent', 'catalog-manager']) {
    assert.equal(byId.get(id).trigger, 'on_demand');
    assert.equal(byId.get(id).scheduleMode, 'on_demand');
  }
});

test('event task commands persist a readable runbook and guardrails', () => {
  const event = AGENT_EVENTS.find(item => item.id === 'catalog-ingestion-agent');
  const command = buildAgentEventCommand(event);
  for (const expected of ['EVENT RUNBOOK', 'Trigger:', 'Cadence:', 'Inputs:', 'Expected outputs:', 'Success criteria:', 'Failure handling:', 'Safety gates:', 'Handoff:']) {
    assert.ok(command.includes(expected), 'runbook missing ' + expected);
  }
  assert.match(command, /Never import from unapproved networks/);
  assert.match(command, /non-joined advertisers/);
});

test('worker scheduler consumes the central event catalog and stores its runbook', () => {
  const route = fs.readFileSync(path.join(__dirname, '..', 'app', 'api', 'agent-run', 'route.js'), 'utf8');
  assert.match(route, /const dailyJobs=AGENT_EVENTS/);
  assert.match(route, /buildAgentEventCommand\(job\)/);
  assert.match(route, /agent-event-catalog\.cjs/);
});
