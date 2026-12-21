'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const middleware = fs.readFileSync(path.join(__dirname, '..', 'middleware.js'), 'utf8');

test('Admin and authentication state-changing routes require a same-origin Origin header', () => {
  assert.match(middleware, /function isSameOriginMutation\(request\)/);
  assert.match(middleware, /const protectedMutationPath = pathname === '\/api\/auth'[\s\S]*?pathname\.startsWith\('\/api\/admin\/'\)/);
  assert.match(middleware, /const mutationMethod = \['POST', 'PUT', 'PATCH', 'DELETE'\]\.includes\(request\.method\)/);
  assert.match(middleware, /if \(protectedMutationPath && mutationMethod && !isSameOriginMutation\(request\)\)/);
  assert.match(middleware, /return new NextResponse\('Forbidden',\s*\{\s*status: 403/);
});

test('Origin validation rejects missing or malformed origins and compares normalized origins', () => {
  assert.match(middleware, /if \(!origin\) return false/);
  assert.match(middleware, /new URL\(origin\)\.origin === request\.nextUrl\.origin/);
  assert.match(middleware, /catch \{\s*return false/);
});

test('Read-only auth checks and the scheduled agent worker are not blocked by the mutation guard', () => {
  assert.match(middleware, /const mutationMethod = \['POST', 'PUT', 'PATCH', 'DELETE'\]/);
  assert.doesNotMatch(middleware, /pathname === '\/api\/agent-run'[\s\S]{0,100}protectedMutationPath/);
});
