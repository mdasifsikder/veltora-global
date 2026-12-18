'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');

test('daily agent queue ignores prior needs-approval tasks when checking recent work', () => {
  assert.match(source, /select\('id'\)\.eq\('agent_name',job\.id\)\.in\('status',\['queued','running','completed'\]\)\.gte\('created_at',jobCutoff\)/);
  assert.match(source, /if\(!control\?\.enabled\|\|control\.integration_status!=='ready'\)continue/);
  assert.match(source, /intervalMinutes=Number\(job\.intervalMinutes\)\|\|23\*60/);
});
