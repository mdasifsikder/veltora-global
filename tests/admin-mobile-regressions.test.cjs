const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const adminPage = fs.readFileSync(path.join(root, 'app/admin/page.js'), 'utf8');
const ceoRoute = fs.readFileSync(path.join(root, 'app/api/admin/ceo-chat/route.js'), 'utf8');

test('owner dashboard constrains mobile width and form controls', () => {
  assert.match(adminPage, /w-full max-w-full overflow-x-hidden/);
  assert.match(adminPage, /lg:grid-cols-\[220px_minmax\(0,1fr\)\]/);
  assert.match(adminPage, /min-w-0 w-full max-w-full rounded-lg bg-slate-800 p-3 text-xs/);
  assert.match(adminPage, /flex-col items-stretch gap-3[\s\S]*?sm:flex-row/);
});

test('dashboard refresh reports errors instead of silently failing', () => {
  assert.match(adminPage, /const refresh=async\(\)=>\{[\s\S]*?setError\(e\.message\|\|'Dashboard refresh failed\.'\)/);
  assert.match(adminPage, /onClick=\{refresh\}/);
});

test('CEO message remains in the input when the AI provider is unavailable', () => {
  assert.match(adminPage, /setMeetingMessages\(next\);setMeetingBusy\(true\);try\{/);
  assert.match(adminPage, /catch\(e\)\{setMeetingInput\(message\);setError\(e\.message/);
});

test('CEO API returns a safe retry message for provider overloads', () => {
  assert.match(ceoRoute, /\[429, 500, 503, 504\]/);
  assert.match(ceoRoute, /Retry-After': '30'/);
  assert.match(ceoRoute, /AI সেবা এই মুহূর্তে অতিরিক্ত ব্যস্ত/);
  assert.match(ceoRoute, /return fail\('CEO মিটিংয়ের উত্তর তৈরি করা যায়নি। আবার চেষ্টা করো।', 502\)/);
});
