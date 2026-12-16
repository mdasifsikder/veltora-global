'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const route = fs.readFileSync(path.join(root, 'app/api/storefront-products/route.js'), 'utf8');
const edge = fs.readFileSync(path.join(root, 'netlify/edge-functions/storefront-market.js'), 'utf8');
const config = fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8');
const docs = fs.readFileSync(path.join(root, 'docs/netlify-free-hosting-migration.md'), 'utf8');

test('storefront supports Netlify GeoIP without removing Vercel country support', () => {
  assert.ok(route.includes("req.headers.get('x-vercel-ip-country')"));
  assert.ok(route.includes("req.headers.get('x-market-country')"));
  assert.ok(edge.includes('context.geo?.country?.code'));
  assert.ok(edge.includes("headers.set('x-market-country', countryCode)"));
  assert.ok(edge.includes('context.next(new Request(request, { headers }))'));
});

test('Netlify config uses Next.js build and Node 22 with the storefront GeoIP edge function', () => {
  assert.ok(config.includes('command = "npm run build"'));
  assert.ok(config.includes('publish = ".next"'));
  assert.ok(config.includes('NODE_VERSION = "22"'));
  assert.ok(config.includes('function = "storefront-market"'));
});

test('hosting operations distinguish Vercel Production from Netlify previews and protect secrets', () => {
  assert.ok(docs.includes('Vercel is the canonical Production host: `https://veltora-global.vercel.app`'));
  assert.ok(docs.includes('Netlify is used only for pull-request Deploy Previews'));
  assert.ok(docs.includes('never paste them into GitHub, this chat, or source files'));
  assert.ok(docs.includes('AFFILIATE_CREDENTIALS_ENCRYPTION_KEY'));
  assert.ok(docs.includes('SUPABASE_CRON_SECRET'));
  assert.ok(docs.includes('A ready Deploy Preview does not bypass this limit'));
  assert.ok(!docs.includes('prepared, not deployed'));
  assert.ok(!docs.includes('No Netlify URL or production migration is claimed'));
});


test('agent outreach drafts use the live Vercel Production URL', () => {
  const agentRoute = fs.readFileSync(path.join(root, 'app/api/agent-run/route.js'), 'utf8');
  assert.ok(agentRoute.includes('https://veltora-global.vercel.app/'));
  assert.ok(!agentRoute.includes('https://veltora-global.netlify.app/'));
});
