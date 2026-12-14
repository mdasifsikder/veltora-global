-- Keep the login rate-limit storage private while exposing only a service-role-gated RPC.
-- The application uses the normal public PostgREST profile; this wrapper avoids exposing
-- the private schema itself through the Supabase Data API.
CREATE OR REPLACE FUNCTION public.admin_login_gate(p_key_hash text, p_action text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.admin_login_gate(p_key_hash, p_action);
$$;

REVOKE ALL ON FUNCTION public.admin_login_gate(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_login_gate(text, text) TO service_role;
