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


test('agent worker GET requests cannot execute queued tasks', () => {
  assert.match(source, /export async function GET\(\)\s*\{[\s\S]*?status:\s*405/);
  assert.doesNotMatch(source, /export async function GET\(req\)\s*\{\s*return POST\(req\)/);
});


test('scheduled worker limits each invocation to one queued task', () => {
  assert.match(source, /const WORKER_TASK_BATCH_SIZE = 1/);
  assert.ok(source.includes(".order('created_at',{ascending:true}).limit(WORKER_TASK_BATCH_SIZE)"));
});
