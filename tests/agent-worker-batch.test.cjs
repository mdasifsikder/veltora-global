'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('agent worker processes a small sequential batch per invocation', () => {
  const source = fs.readFileSync(path.join(__dirname, '../app/api/agent-run/route.js'), 'utf8');
  assert.match(source, /order\('created_at',\s*\{\s*ascending:\s*true\s*\}\)\.limit\(3\)/);
  assert.match(source, /for\s*\(const task of tasks\s*\?\?\s*\[\]\)/);
  assert.match(source, /\.eq\('id',\s*task\.id\)\.eq\('status',\s*'queued'\)/);
});
