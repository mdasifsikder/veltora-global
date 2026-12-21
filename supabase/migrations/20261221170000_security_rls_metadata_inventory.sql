-- Read-only inventory of public table RLS and ACL exposure.
-- This function returns metadata only and is callable by service_role only.
CREATE OR REPLACE FUNCTION public.security_rls_inventory()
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
  inventory AS (
    SELECT
      c.relname AS table_name,
      c.relrowsecurity AS rls_enabled,
      c.relforcerowsecurity AS force_rls,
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
      WHERE x.privilege_type IN ('SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER')
    ) AS acl ON true
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r','p')
      AND c.relpersistence <> 't'
  )
  SELECT pg_catalog.jsonb_build_object(
    'status', 'completed',
    'checked_at', pg_catalog.now(),
    'table_count', pg_catalog.count(*),
    'rls_disabled_tables',
      COALESCE(pg_catalog.jsonb_agg(table_name ORDER BY table_name) FILTER (WHERE NOT rls_enabled), '[]'::jsonb),
    'unprotected_public_tables',
      COALESCE(pg_catalog.jsonb_agg(table_name ORDER BY table_name)
        FILTER (WHERE NOT rls_enabled AND (public_grant OR anon_grant OR authenticated_grant)), '[]'::jsonb),
    'rls_enabled_tables',
      pg_catalog.count(*) FILTER (WHERE rls_enabled),
    'force_rls_tables',
      pg_catalog.count(*) FILTER (WHERE force_rls)
  )
  FROM inventory;
$function$;

REVOKE ALL ON FUNCTION public.security_rls_inventory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.security_rls_inventory() TO service_role;\n\nUPDATE public.agent_settings\nSET description = 'Runs daily read-only public-route HTTP/header checks and a service-role-only inventory of public-schema RLS/ACL exposure. Findings are sanitized and queued for private owner review. No active exploitation, private row access, blocking, code changes, deployment, or secret rotation is authorized.',\n    capabilities = '[\"allowlisted_passive_public_route_checks\",\"http_security_header_baseline\",\"daily_read_only_security_report\",\"sanitized_private_owner_review_handoff\",\"read_only_rls_acl_inventory\"]'::jsonb,\n    updated_at = now()\nWHERE id = 'security-auditor';
