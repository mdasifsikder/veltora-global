const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('affiliate encryption key is generated inside Vault and exposed only to service_role', () => {
  const migration = read('supabase/migrations/20261215040000_affiliate_credential_key_vault.sql');
  assert.match(migration, /vault\.create_secret/);
  assert.match(migration, /extensions\.gen_random_bytes\(32\)/);
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_affiliate_credentials_encryption_key\(\) FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.get_affiliate_credentials_encryption_key\(\) TO service_role/);
});

test('server crypto helper uses legacy env override or the protected Vault RPC', () => {
  const helper = read('lib/server-affiliate-credential-crypto.js');
  assert.match(helper, /process\.env\.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY/);
  assert.match(helper, /rpc\('get_affiliate_credentials_encryption_key'\)/);
  assert.match(helper, /createCipheriv\('aes-256-gcm'/);
  assert.match(helper, /createDecipheriv\('aes-256-gcm'/);
});

test('all server credential consumers use the shared Vault-backed crypto helper', () => {
  const files = [
    'app/api/admin/networks/credentials/route.js',
    'app/api/admin/networks/cj/test/route.js',
    'app/api/admin/networks/cj/import/route.js',
    'app/api/admin/networks/cj/discover/route.js',
    'app/api/admin/networks/ebay/search/route.js',
    'app/api/network-search/route.js',
    'app/api/agent-run/route.js',
    'lib/server-cj-commissions.js',
    'lib/server-cj-prospects.js'
  ];
  for (const file of files) {
    const source = read(file);
    assert.match(source, /server-affiliate-credential-crypto/);
    assert.doesNotMatch(source, /process\.env\.AFFILIATE_CREDENTIALS_ENCRYPTION_KEY/);
    assert.doesNotMatch(source, /\bdecrypt\(saved\.encrypted_payload\)/);
  }
});

test('CJ credential recovery requires the complete PAT, CID and PID set before replacing unreadable ciphertext', () => {
  const route = read('app/api/admin/networks/credentials/route.js');
  assert.match(route, /\['api_token', 'company_id', 'promotional_property_id'\]/);
  assert.match(route, /required\.every\(field => Boolean\(updates\[field\]\)\)/);
  assert.match(route, /Re-enter all required fields for this network together/);
  assert.match(route, /await encryptAffiliateCredentials/);
});

test('CJ Admin credential form prompts replacement when the previous encryption key failed', () => {
  const page = read('app/owner-networks/page.js');
  assert.match(page, /oldKeyUnavailable/);
  assert.match(page, /setReplaceExistingCredentials\(oldKeyUnavailable\)/);
  assert.match(page, /checked=\{replaceExistingCredentials\}/);
  assert.match(page, /key==='api_token'.*key==='company_id'.*key==='promotional_property_id'/);
});
