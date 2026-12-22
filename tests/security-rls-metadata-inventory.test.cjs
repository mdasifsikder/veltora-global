'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261221132226_security_rls_metadata_inventory.sql'), 'utf8');

test('security inventory is read-only and restricted to the service role', () => {
  assert.match(migration, /RETURNS jsonb[\s\S]*?LANGUAGE sql[\s\S]*?STABLE[\s\S]*?SECURITY INVOKER/i);
  assert.match(migration, /n\.nspname = 'public'/);
  assert.match(migration, /c\.relkind IN \('r','p'\)/);
  assert.match(migration, /unprotected_public_tables/);
  assert.match(migration, /REVOKE ALL[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE[\s\S]*TO service_role/i);
  assert.doesNotMatch(migration, /INSERT INTO|UPDATE public\.(products|customers|orders)|DELETE FROM/i);
});

const functionMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261222083500_security_definer_function_metadata_inventory.sql'), 'utf8');

test('SECURITY DEFINER inventory is metadata-only and service-role-only', () => {
  assert.match(functionMigration, /CREATE OR REPLACE FUNCTION public\\.security_function_inventory\\(\\)/);
  assert.match(functionMigration, /SECURITY INVOKER/i);
  assert.match(functionMigration, /p\\.prosecdef = true/);
  assert.match(functionMigration, /public_execute/);
  assert.match(functionMigration, /anon_execute/);
  assert.match(functionMigration, /authenticated_execute/);
  assert.match(functionMigration, /fixed_search_path/);
  assert.match(functionMigration, /REVOKE ALL ON FUNCTION public\\.security_function_inventory\\(\\) FROM PUBLIC, anon, authenticated/i);
  assert.match(functionMigration, /GRANT EXECUTE ON FUNCTION public\\.security_function_inventory\\(\\) TO service_role/i);
  assert.doesNotMatch(functionMigration, /pg_get_functiondef|prosrc|INSERT INTO|UPDATE public\\.products|DELETE FROM/i);
});
