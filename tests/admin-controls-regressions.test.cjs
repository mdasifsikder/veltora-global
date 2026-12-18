const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const adminPage = fs.readFileSync(path.join(root, 'app/admin/page.js'), 'utf8');
const adminApi = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
const networkApi = fs.readFileSync(path.join(root, 'app/api/admin/networks/route.js'), 'utf8');
const middleware = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8');
const networkPage = fs.readFileSync(path.join(root, 'app/owner-networks/page.js'), 'utf8');
const cjPage = fs.readFileSync(path.join(root, 'app/owner-networks/cj/page.js'), 'utf8');

test('admin mutation forms are wired to submit handlers', () => {
  const formCount = (adminPage.match(/<form/g) || []).length;
  const submitCount = (adminPage.match(/onSubmit=/g) || []).length;
  assert.ok(formCount >= 7, 'expected login and admin data forms');
  assert.equal(formCount, submitCount, 'every form must have an onSubmit handler');
});

test('primary admin interactive actions have matching handlers', () => {
  for (const name of ['refresh','logout','updateAgent','decideApproval','updateConversion','runWorker','sendMeetingMessage','queueLastMeetingInstruction','startVoiceInput','stopVoiceInput']) {
    assert.ok(adminPage.includes('const ' + name + '=') || adminPage.includes('function ' + name + '('), name + ' handler is missing');
  }
  for (const action of ['onClick={refresh}','onClick={runWorker}','onClick={sendMeetingMessage}']) {
    assert.ok(adminPage.includes(action), 'missing button action ' + action);
  }
});

test('admin API supports product, market, partner, task and settings form actions', () => {
  for (const type of ['product','product-market','delete-product-market','automation-control','ads-settings','delete-product','partner','delete-partner','conversion','task']) {
    assert.ok(adminApi.includes("type === '" + type + "'") || adminApi.includes("type !== '" + type + "'"), 'missing API action ' + type);
  }
  assert.ok(networkApi.includes('export async function GET'));
  assert.ok(networkApi.includes('export async function POST'));
  assert.ok(networkApi.includes('export async function PATCH'));
});

test('approval and agent controls are handled by protected PATCH routes', () => {
  for (const type of ['agent-control','approval-decision','conversion-status']) {
    assert.ok(adminApi.includes("body.type === '" + type + "'"), 'missing PATCH action ' + type);
  }
});

test('affiliate network pages are reachable but retain session and API protection', () => {
  assert.match(middleware, /pathname === '\/owner-networks' \|\| pathname\.startsWith\('\/owner-networks\/'\)[\s\S]*?hardenPrivateResponse\(NextResponse\.next\(\), \{ sameOriginFrame: true \}\)/);
  assert.match(middleware, /response\.headers\.set\('X-Frame-Options', sameOriginFrame \? 'SAMEORIGIN' : 'DENY'\)/);
  assert.match(networkPage, /request\('\/api\/auth'\)/);
  assert.match(cjPage, /fetch\('\/api\/auth'\)/);
  assert.match(networkApi, /verifyAdminSession\(token\)/);
  assert.doesNotMatch(middleware, /if \(pathname === '\/owner-networks' \|\| pathname\.startsWith\('\/owner-networks\/'\)\) \{\s*return hardenPrivateResponse\(new NextResponse\('Not Found'/);
});


test('CJ fallback never presents tracking-link evidence as confirmed advertiser approval', () => {
  const cjApi = fs.readFileSync(path.join(root, 'app/api/admin/networks/cj/discover/route.js'), 'utf8');
  assert.match(cjApi, /relationship_status_verified: false/);
  assert.match(cjApi, /relationship_status: 'unconfirmed'/);
  assert.match(cjApi, /joined_advertiser_count: null/);
  assert.match(cjApi, /relationship_status_verified: true/);
  assert.match(cjPage, /result\.relationship_status_verified !== false/);
  assert.match(cjPage, /redirect destination not independently checked/);
  assert.doesNotMatch(cjPage, /click_url_verified/);
});

test('the affiliate worker has no duplicate recurring GitHub schedule', () => {
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/daily_autonomous_bot.yml'), 'utf8');
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s+schedule:/m);
  assert.match(workflow, /Supabase Cron is the sole recurring scheduler/);
});

test('deployment and database guidance matches the active Vercel and Supabase setup', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(readme, /https:\/\/veltora-global\.vercel\.app/);
  assert.match(readme, /Supabase Cron is the sole recurring scheduler/);
  assert.match(readme, /duplicate timestamp prefixes/);
  assert.match(envExample, /Vercel > Project Settings/);
  assert.match(envExample, /SUPABASE_CRON_SECRET/);
  assert.doesNotMatch(envExample, /Netlify > Site configuration/);
  assert.doesNotMatch(readme, /calls `\/api\/agent-run` every 5 minutes/);
});

test('hosting operations documentation describes Vercel Production and Netlify preview-only setup', () => {
  const hostingDoc = fs.readFileSync(path.join(root, 'docs/netlify-free-hosting-migration.md'), 'utf8');
  const runtimeDoc = fs.readFileSync(path.join(root, 'docs/production-runtime-configuration.md'), 'utf8');
  assert.match(hostingDoc, /Vercel is the canonical Production host: `https:\/\/veltora-global\.vercel\.app`/);
  assert.match(hostingDoc, /Netlify is used only for pull-request Deploy Previews/);
  assert.match(runtimeDoc, /SUPABASE_CRON_SECRET/);
  assert.match(runtimeDoc, /manual-dispatch only/);
});


test('browser-agent completion remains completed when secondary audit logging fails', () => {
  const handler = adminApi.match(/if \(type === 'browser-agent-result'\)[\s\S]*?if \(type === 'product'\)/);
  assert.ok(handler, 'browser-agent result handler must exist');
  assert.match(handler[0], /let logWarning = false/);
  assert.match(handler[0], /completion log insert failed/);
  assert.match(handler[0], /return NextResponse\.json\(\{ task: data, log_warning: logWarning \}\)/);
  assert.doesNotMatch(handler[0], /if \(logError\) return fail\(logError\.message, 500\)/);
});
