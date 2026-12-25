'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('marketing signup is separate from the storefront and checkout journey', () => {
  const home = read('components/StorefrontClient.js');
  const product = read('app/product/[id]/page.js');
  const updates = read('app/updates/page.js');
  assert.doesNotMatch(home, /ProductUpdatesSignup/);
  assert.doesNotMatch(product, /ProductUpdatesSignup|marketing-signup/);
  assert.match(home, /href="\/updates"/);
  assert.match(updates, /ProductUpdatesSignup/);
  assert.match(updates, /not a purchase form/i);
});

test('marketing signup requires explicit consent and remains pending until verification is available', () => {
  const component = read('components/ProductUpdatesSignup.js');
  const route = read('app/api/marketing-signup/route.js');
  assert.match(component, /checked=\{consent\}/);
  assert.match(component, /I agree that Veltora may email me/);
  assert.match(component, /pending confirmation/i);
  assert.match(route, /consent_given:\s*true/);
  assert.match(route, /status:\s*'pending_confirmation'/);
  assert.match(route, /consent_source:\s*'product_updates_page'/);
  assert.match(route, /No marketing email is sent here/);
});
