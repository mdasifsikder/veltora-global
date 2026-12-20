'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const route = fs.readFileSync(path.join(__dirname, '../app/ads.txt/route.js'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(__dirname, '../package-lock.json'), 'utf8'));

test('ads.txt is served by a JavaScript route with the configured publisher record', () => {
  assert.match(route, /google\.com, pub-2661036936692240, DIRECT, f08c47fec0942fa0/);
  assert.match(route, /Content-Type': 'text\/plain; charset=utf-8'/);
  assert.equal(fs.existsSync(path.join(__dirname, '../app/ads.txt/route.ts')), false);
});

test('package manifest and lockfile agree without unused TypeScript build dependencies', () => {
  assert.equal(packageJson.devDependencies.typescript, undefined);
  assert.equal(packageJson.devDependencies['@types/node'], undefined);
  assert.equal(packageJson.devDependencies['@types/react'], undefined);
  assert.deepEqual(lock.packages[''].devDependencies, packageJson.devDependencies);
});
