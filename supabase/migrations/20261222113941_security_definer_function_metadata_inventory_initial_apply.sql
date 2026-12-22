-- Read-only inventory of public SECURITY DEFINER function execution grants.
-- Function bodies and application data are never returned. Service-role only.
CREATE OR REPLACE FUNCTION public.security_function_inventory()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
  WITH role_ids AS (
    SELECT
      (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'anon') AS anon_oid,
      (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') AS authenticated_oid
  ),
  functions AS (
    SELECT
      p.proname AS function_name,
      COALESCE(acl.public_execute, false) AS public_execute,
      COALESCE(acl.anon_execute, false) AS anon_execute,
      COALESCE(acl.authenticated_execute, false) AS authenticated_execute,
      EXISTS (
        SELECT 1
        FROM pg_catalog.unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS cfg(setting)
        WHERE setting = 'search_path=pg_catalog'
      ) AS safe_search_path
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    CROSS JOIN role_ids
    LEFT JOIN LATERAL (
      SELECT
        bool_or(a.grantee = 0) AS public_execute,
        bool_or(a.grantee = role_ids.anon_oid) AS anon_execute,
        bool_or(a.grantee = role_ids.authenticated_oid) AS authenticated_execute
      FROM pg_catalog.aclexplode(
        COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
      ) AS a
      WHERE a.privilege_type = 'EXECUTE'
    ) AS acl ON true
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  ),
  exposed AS (
    SELECT *
    FROM functions
    WHERE public_execute OR anon_execute OR authenticated_execute
  )
  SELECT pg_catalog.jsonb_build_object(
    'status', 'completed',
    'checked_at', pg_catalog.now(),
    'security_definer_count', (SELECT pg_catalog.count(*) FROM functions),
    'browser_role_executable_count', (SELECT pg_catalog.count(*) FROM exposed),
    'executable_without_safe_search_path',
      (SELECT pg_catalog.count(*) FROM exposed WHERE NOT safe_search_path),
    'exposed_security_definer_functions',
      COALESCE((
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'function', function_name,
            'public_execute', public_execute,
            'anon_execute', anon_execute,
            'authenticated_execute', authenticated_execute,
            'safe_search_path', safe_search_path
          ) ORDER BY function_name
        )
        FROM exposed
      ), '[]'::jsonb)
  );
$function$;

REVOKE ALL ON FUNCTION public.security_function_inventory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.security_function_inventory() TO service_role;

UPDATE public.agent_settings
SET description = 'Runs daily read-only public-route HTTP/header checks, public-schema table RLS/ACL inventory, Supabase Storage bucket/object-policy metadata inventory, public SECURITY DEFINER function execution-grant/search_path metadata inventory, and reports the Veltora admin-session security design. Findings are sanitized and queued for private owner review. No application rows, function bodies, object contents, auth session rows, active exploitation, blocking, code changes, deployment, or secret rotation are authorized.',
    capabilities = '["allowlisted_passive_public_route_checks","http_security_header_baseline","daily_read_only_security_report","sanitized_private_owner_review_handoff","read_only_rls_acl_inventory","read_only_storage_bucket_policy_inventory","read_only_security_definer_function_metadata_inventory","admin_session_security_design_audit"]'::jsonb,
    updated_at = now()
WHERE id = 'security-auditor';
