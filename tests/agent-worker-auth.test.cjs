'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');

test('agent worker accepts separate GitHub and Supabase cron bearer secrets', () => {
  assert.match(source, /process\.env\.CRON_SECRET/);
  assert.match(source, /process\.env\.SUPABASE_CRON_SECRET/);
  assert.match(source, /secrets\.some\(secret=>safeEqual\(auth/);
});


test('agent worker processes one queued task per invocation to avoid Netlify runtime timeouts', () => {
  assert.match(source, /const WORKER_TASK_BATCH_SIZE = 1;/);
  assert.match(source, /\.order\('created_at',\{ascending:true\}\)\.limit\(WORKER_TASK_BATCH_SIZE\)/);
});
