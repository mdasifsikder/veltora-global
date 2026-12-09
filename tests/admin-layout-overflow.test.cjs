const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../app/admin/page.js'), 'utf8');

test('admin input, select and textarea controls stay within the mobile content column', () => {
  const controls = [...source.matchAll(/className="([^"]*)"/g)].filter(match => {
    const tagStart = source.lastIndexOf('<', match.index);
    const prefix = source.slice(tagStart, match.index);
    return (prefix.startsWith('<input') || prefix.startsWith('<select') || prefix.startsWith('<textarea')) && !prefix.includes('type="checkbox"');
  });
  assert.ok(controls.length >= 30, 'expected the owner dashboard form controls to be covered');
  for (const control of controls) {
    assert.ok(control[1].includes('min-w-0'));
    assert.ok(control[1].includes('w-full'));
    assert.ok(control[1].includes('max-w-full'));
  }
});

test('admin data forms cannot expand beyond their parent grid', () => {
  const forms = [...source.matchAll(/<form[^>]*className="([^"]*)"/g)].map(match => match[1]).filter(className => !className.includes('max-w-sm'));
  assert.ok(forms.length >= 6);
  for (const form of forms) {
    assert.ok(form.includes('min-w-0'));
    assert.ok(form.includes('w-full'));
    assert.ok(form.includes('max-w-full'));
  }
});
