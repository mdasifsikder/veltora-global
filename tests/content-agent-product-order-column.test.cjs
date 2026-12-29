'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Content Agent orders by a column that exists in the production products schema', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app', 'api', 'agent-run', 'route.js'), 'utf8');
  const start = source.indexOf("agentId==='content-agent'");
  const end = source.indexOf("agentId==='security-auditor'", start);
  assert.ok(start >= 0 && end > start, 'Content Agent branch must exist');
  const branch = source.slice(start, end);
  assert.match(branch, /order\('created_at'/);
  assert.doesNotMatch(branch, /order\('updated_at'/);
});
