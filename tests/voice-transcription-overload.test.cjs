const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const route = fs.readFileSync(path.join(__dirname, '../app/api/admin/ceo-chat/route.js'), 'utf8');

test('voice transcription overload returns a safe retry response', () => {
  assert.match(route, /ভয়েস সেবা এই মুহূর্তে ব্যস্ত/);
  assert.match(route, /Retry-After': '30'/);
  assert.match(route, /ভয়েস ট্রান্সক্রিপশন তৈরি করা যায়নি। আবার রেকর্ড করো।/);
});
