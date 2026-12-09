const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../app/admin/page.js'), 'utf8');

test('admin input, select and textarea controls stay within the mobile content column', () => {
  const controls = [...source.matchAll(/className="([^"]*)"/g)].filter(match => {
    const tagStart = source.lastIndexOf('<', match.index);
    const prefix = source.slice(tagStart, match.index);
    return /^<(input|select|textarea)\\b/.test(prefix) && !/type="checkbox"/.test(prefix);
  });
  assert.ok(controls.length >= 30, 'expected the owner dashboard form controls to be covered');
  for (const control of controls) {
    assert.match(control[1], /\\bmin-w-0\\b/);
    assert.match(control[1], /\\bw-full\\b/);
    assert.match(control[1], /\\bmax-w-full\\b/);
  }
});

test('admin data forms cannot expand beyond their parent grid', () => {
  const forms = [...source.matchAll(/<form\\b[\\s\\S]*?className="([^"]*)"/g)].map(match => match[1]);
  assert.ok(forms.length >= 6);
  for (const form of forms) {
    assert.match(form, /\\bmin-w-0\\b/);
    assert.match(form, /\\bw-full\\b/);
    assert.match(form, /\\bmax-w-full\\b/);
  }
});
