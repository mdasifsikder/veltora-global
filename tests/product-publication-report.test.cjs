'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('product research report does not falsely require owner approval for eligible products', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');
  assert.match(source, /Product Quality Agent separately auto-publishes only products that pass every server-side evidence check/i);
  assert.doesNotMatch(source, /Auto-published: 0 \(owner review required\)/i);
});
