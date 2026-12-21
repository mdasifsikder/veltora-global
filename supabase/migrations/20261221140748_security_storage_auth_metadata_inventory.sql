-- Read-only metadata inventory for Supabase Storage exposure.
-- Never reads storage object rows or file contents; callable only by service_role.
CREATE OR REPLACE FUNCTION public.security_storage_inventory()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, storage
AS $function$
  WITH role_ids AS (
    SELECT
      (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'anon') AS anon_oid,
      (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') AS authenticated_oid
  ),
  storage_table AS (
    SELECT
      c.relrowsecurity AS rls_enabled,
      COALESCE(acl.public_grant, false) AS public_grant,
      COALESCE(acl.anon_grant, false) AS anon_grant,
      COALESCE(acl.authenticated_grant, false) AS authenticated_grant
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN role_ids
    LEFT JOIN LATERAL (
      SELECT
        bool_or(x.grantee = 0) AS public_grant,
        bool_or(x.grantee = role_ids.anon_oid) AS anon_grant,
        bool_or(x.grantee = role_ids.authenticated_oid) AS authenticated_grant
      FROM pg_catalog.aclexplode(
        COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
      ) AS x
      WHERE x.privilege_type IN ('SELECT','INSERT','UPDATE','DELETE','TRUNCATE')
    ) AS acl ON true
    WHERE n.nspname = 'storage' AND c.relname = 'objects' AND c.relkind IN ('r','p')
  ),
  bucket_inventory AS (
    SELECT
      count(*)::integer AS bucket_count,
      COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'name', b.name,
            'public', b.public,
            'file_size_limit', b.file_size_limit,
            'allowed_mime_types', b.allowed_mime_types
          ) ORDER BY b.name
        ), '[]'::jsonb
      ) AS buckets,
      COALESCE(
        jsonb_agg(b.name ORDER BY b.name) FILTER (WHERE b.public = true),
        '[]'::jsonb
      ) AS public_buckets
    FROM storage.buckets b
  ),
  policy_inventory AS (
    SELECT
      count(*)::integer AS policy_count,
      COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'name', p.policyname,
            'roles', p.roles,
            'command', p.cmd
          ) ORDER BY p.policyname
        ), '[]'::jsonb
      ) AS policies
    FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
  )
  SELECT jsonb_build_object(
    'status', 'completed',
    'checked_at', now(),
    'bucket_count', b.bucket_count,
    'buckets', b.buckets,
    'public_buckets', b.public_buckets,
    'storage_policy_count', p.policy_count,
    'storage_policies', p.policies,
    'storage_objects_rls_enabled', COALESCE(s.rls_enabled, false),
    'storage_objects_public_grant', COALESCE(s.public_grant, false),
    'storage_objects_anon_grant', COALESCE(s.anon_grant, false),
    'storage_objects_authenticated_grant', COALESCE(s.authenticated_grant, false),
    'storage_objects_unprotected_public_access',
      CASE WHEN s.rls_enabled IS FALSE
        AND (s.public_grant OR s.anon_grant OR s.authenticated_grant)
      THEN true ELSE false END
  )
  FROM bucket_inventory b
  CROSS JOIN policy_inventory p
  LEFT JOIN storage_table s ON true;
$function$;

REVOKE ALL ON FUNCTION public.security_storage_inventory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.security_storage_inventory() TO service_role;

UPDATE public.agent_settings
SET description = 'Runs daily read-only public-route HTTP/header checks, public-schema RLS/ACL inventory, Supabase Storage bucket/object-policy metadata inventory, and reports the Veltora admin-session security design. Findings are sanitized and queued for private owner review. No application rows, object contents, auth session rows, active exploitation, blocking, code changes, deployment, or secret rotation are authorized.',
    capabilities = '["allowlisted_passive_public_route_checks","http_security_header_baseline","daily_read_only_security_report","sanitized_private_owner_review_handoff","read_only_rls_acl_inventory","read_only_storage_bucket_policy_inventory","admin_session_security_design_audit"]'::jsonb,
    updated_at = now()
WHERE id = 'security-auditor';
