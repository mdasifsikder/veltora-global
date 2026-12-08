'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('manual CJ import always creates unpublished drafts', () => {
  const source = read('app/api/admin/networks/cj/import/route.js');
  assert.match(source, /is_published:\s*false/);
  assert.doesNotMatch(source, /is_published:\s*Boolean\s*\(/);
  assert.match(source, /drafts:\s*imported/);
  assert.match(source, /owner reviews and explicitly publishes it/i);
});

test('scheduled CJ sync always creates unpublished drafts', () => {
  const source = read('app/api/agent-run/route.js');
  assert.match(source, /is_published:false/);
  assert.doesNotMatch(source, /is_published:Boolean\s*\(/);
  assert.match(source, /published:0,drafts:imported/);
  assert.match(source, /owner reviews and explicitly publishes it/i);
});

test('CJ catalog UI describes imports as unpublished drafts', () => {
  const source = read('app/owner-networks/cj/page.js');
  assert.match(source, /Import joined products as unpublished drafts/);
  assert.match(source, /create unpublished drafts/);
});
