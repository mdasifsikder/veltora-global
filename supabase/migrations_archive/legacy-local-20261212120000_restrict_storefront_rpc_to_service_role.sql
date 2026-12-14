-- ARCHIVED: local timestamp did not match the exact applied Supabase migration version.
-- Do not run this file; the exact remote-versioned migration is in supabase/migrations/.
-- The storefront RPC is intentionally callable only by trusted server code.
-- Both storefront API routes now use adminDb() with the server-only service role.
-- SECURITY INVOKER avoids bypassing RLS if this function is ever granted more broadly.
ALTER FUNCTION public.get_verified_storefront_products(text, text, integer) SECURITY INVOKER;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  TO service_role;
