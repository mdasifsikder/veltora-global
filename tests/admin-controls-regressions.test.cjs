const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const adminPage = fs.readFileSync(path.join(root, 'app/admin/page.js'), 'utf8');
const adminApi = fs.readFileSync(path.join(root, 'app/api/admin/route.js'), 'utf8');
const networkApi = fs.readFileSync(path.join(root, 'app/api/admin/networks/route.js'), 'utf8');

test('admin mutation forms are wired to submit handlers', () => {
  const forms = [...adminPage.matchAll(/<form\\b[^>]*>/g)].map(match => match[0]);
  assert.ok(forms.length >= 7, 'expected login and admin data forms');
  for (const form of forms) assert.match(form, /onSubmit=/, form);
});

test('admin interactive actions have matching handlers', () => {
  for (const name of ['refresh','logout','updateAgent','decideApproval','updateConversion','runWorker','sendMeetingMessage','queueLastMeetingInstruction','startVoiceInput','stopVoiceInput']) {
    assert.match(adminPage, new RegExp('(?:const|function)\\s+' + name + '\\s*=|function\\s+' + name + '\\s*\\('), name + ' handler is missing');
  }
  assert.match(adminPage, /onClick=\\{refresh\\}/);
  assert.match(adminPage, /onClick=\\{runWorker\\}/);
  assert.match(adminPage, /onClick=\\{sendMeetingMessage\\}/);
});

test('admin API supports the product, market, partner, task and settings form actions', () => {
  for (const type of ['product','product-market','delete-product-market','automation-control','ads-settings','delete-product','partner','delete-partner','conversion','task']) {
    assert.ok(adminApi.includes("type === '" + type + "'") || adminApi.includes("type !== '" + type + "'"), 'missing API action ' + type);
  }
  assert.match(networkApi, /export async function (GET|POST|PATCH)/);
});

test('approval and agent controls are handled by protected PATCH routes', () => {
  for (const type of ['agent-control','approval-decision','conversion-status']) {
    assert.ok(adminApi.includes("body.type === '" + type + "'"), 'missing PATCH action ' + type);
  }
});
