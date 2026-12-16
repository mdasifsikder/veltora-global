'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app/api/agent-run/route.js'), 'utf8');
const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));

test('agent worker accepts separate GitHub and Supabase cron bearer secrets', () => {
  assert.match(source, /process\.env\.CRON_SECRET/);
  assert.match(source, /process\.env\.SUPABASE_CRON_SECRET/);
  assert.match(source, /secrets\.some\(secret=>safeEqual\(auth/);
});

test('Vercel Cron GET delegates to the same authenticated worker as POST', () => {
  assert.match(source, /export async function GET\(req\)\s*\{\s*return POST\(req\);\s*\}/);
  assert.match(source, /if\(!await authorized\(req\)\)return NextResponse\.json\(\{error:'Unauthorized'\},\{status:401\}\)/);
  assert.ok(Array.isArray(vercel.crons));
  assert.ok(vercel.crons.some((cron) => cron.path === '/api/agent-run' && cron.schedule === '0 6 * * *'));
});

test('daily scheduler rotates a bounded batch instead of flooding the task queue', () => {
  assert.match(source, /const scheduledDailyJobs=dailyJobs\.slice\(dailyBatchIndex\*3,dailyBatchIndex\*3\+3\)/);
  assert.match(source, /for\(const job of scheduledDailyJobs\)/);
});
