'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('AdSense loader is only rendered after explicit advertising consent', () => {
  const layout = read('app/layout.js');
  const banner = read('components/AdSenseBanner.js');
  const consent = read('components/ConsentManager.js');
  const privacy = read('app/privacy/page.js');
  const adConfig = read('app/api/ad-config/route.js');

  assert.doesNotMatch(layout, /adsbygoogle\.js/);
  assert.match(banner, /localStorage\.getItem\('veltora_privacy_choice'\)==='all'/);
  assert.match(banner, /if\(!config\|\|!adsAllowed\)return null/);
  assert.match(banner, /<Script[\s\S]*?src=\{'https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/);
  assert.match(consent, /ad_storage: advertising/);
  assert.match(privacy, /the AdSense loader is not added/);
  assert.match(adConfig, /x-vercel-ip-country/);
  assert.match(adConfig, /CMP_REQUIRED_COUNTRIES/);
  assert.match(adConfig, /if\(!country\|\|CMP_REQUIRED_COUNTRIES\.has\(country\)\)/);
  assert.equal((layout + banner).match(/adsbygoogle\.js/g)?.length, 1);
});
