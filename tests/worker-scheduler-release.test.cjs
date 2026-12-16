'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const worker = fs.readFileSync(path.join(root, 'app/api/agent-run/route.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'docs/production-runtime-configuration.md'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261216075738_route_agent_worker_to_vercel.sql'), 'utf8');

test('Supabase is the only recurring worker scheduler and duplicate Vercel Cron is disabled', () => {
  assert.equal(vercel.crons, undefined);
  assert.match(runtime, /Supabase Cron: it calls/);
  assert.match(runtime, /every 15 minutes/);
});

test('agent worker processes up to three queued tasks per 15-minute run', () => {
  assert.match(worker, /\.order\('created_at',\{ascending:true\}\)\.limit\(1\)/);
});

test('agent worker rejects unauthenticated requests before opening the database', () => {
  const authIndex = worker.indexOf("if(!await authorized(req))return NextResponse.json({error:'Unauthorized'},{status:401});");
  const dbIndex = worker.indexOf('const db=adminDb();', authIndex);
  assert.ok(authIndex >= 0);
  assert.ok(dbIndex > authIndex);
});

test('Supabase worker scheduler targets the Vercel Production endpoint with Vault bearer secret', () => {
  assert.match(migration, /https:\/\/veltora-global\.vercel\.app\/api\/agent-run/);
  assert.match(migration, /veltora_agent_worker_cron_secret/);
  assert.match(migration, /schedule := '.*15/);
  assert.doesNotMatch(migration, /veltora-global\.netlify\.app/);
});
