'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildProductPublicationHandoffTasks } = require('../lib/product-publication-agent-handoff.cjs');

test('publication event creates separate content and marketing handoffs only for enabled agents', () => {
  const tasks = buildProductPublicationHandoffTasks([
    { id: 'p-2', link_verified_at: '2026-12-29T06:00:00Z', market_verified_at: '2026-12-29T06:01:00Z' },
    { id: 'p-1', link_verified_at: '2026-12-29T05:00:00Z', market_verified_at: '2026-12-29T05:01:00Z' }
  ], { contentEnabled: true, marketingEnabled: true });

  assert.equal(tasks.length, 2);
  assert.deepEqual(tasks.map((task) => task.agent_name).sort(), ['content-agent', 'marketing-agent']);
  assert.notEqual(tasks[0].title, tasks[1].title);
  assert.ok(tasks.every((task) => task.title.includes('Product publication handoff:')));
  assert.ok(tasks.every((task) => task.command.includes('p-1, p-2')));
  assert.ok(tasks.every((task) => task.command.includes('No external publishing')));
});

test('publication event does not enqueue disabled specialists', () => {
  const tasks = buildProductPublicationHandoffTasks([
    { id: 'p-1', link_verified_at: '2026-12-29T05:00:00Z', market_verified_at: '2026-12-29T05:01:00Z' }
  ], { contentEnabled: false, marketingEnabled: true });

  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].agent_name, 'marketing-agent');
});

test('publication handoff event key is stable and changes when verification evidence changes', () => {
  const first = [{ id: 'p-1', link_verified_at: '2026-12-29T05:00:00Z', market_verified_at: '2026-12-29T05:01:00Z' }];
  const repeated = [{ id: 'p-1', link_verified_at: '2026-12-29T05:00:00Z', market_verified_at: '2026-12-29T05:01:00Z' }];
  const refreshed = [{ id: 'p-1', link_verified_at: '2026-12-29T05:00:00Z', market_verified_at: '2026-12-29T07:01:00Z' }];

  const title = (rows) => buildProductPublicationHandoffTasks(rows, { contentEnabled: true })[0].title;
  assert.equal(title(first), title(repeated));
  assert.notEqual(title(first), title(refreshed));
});

test('empty publication event creates no handoffs', () => {
  assert.deepEqual(buildProductPublicationHandoffTasks([], { contentEnabled: true, marketingEnabled: true }), []);
});
