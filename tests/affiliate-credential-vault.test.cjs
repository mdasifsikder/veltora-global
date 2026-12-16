'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('affiliate credentials use the service-role Supabase Vault key for AES-256-GCM', async () => {
  const { encryptAffiliateCredentials, decryptAffiliateCredentials } = await import('../lib/server-affiliate-credentials.js');
  const key = Buffer.alloc(32, 7).toString('base64');
  const calls = [];
  const db = { rpc: async name => { calls.push(name); return { data: key, error: null }; } };
  const credentials = { api_token: 'test-provider-token', company_id: '123456' };
  const encrypted = await encryptAffiliateCredentials(credentials, db);
  assert.match(encrypted, /^v1\./);
  assert.deepEqual(await decryptAffiliateCredentials(encrypted, db), credentials);
  assert.deepEqual(calls, ['get_affiliate_credentials_encryption_key', 'get_affiliate_credentials_encryption_key']);
});

test('affiliate credential encryption fails closed when Supabase Vault is unavailable', async () => {
  const { encryptAffiliateCredentials, decryptAffiliateCredentials } = await import('../lib/server-affiliate-credentials.js');
  const db = { rpc: async () => ({ data: null, error: new Error('RPC unavailable') }) };
  await assert.rejects(encryptAffiliateCredentials({ api_token: 'x' }, db), /unavailable from Supabase Vault/);
  await assert.rejects(decryptAffiliateCredentials('v1.a.b.c', db), /unavailable from Supabase Vault/);
});
