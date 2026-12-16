-- ARCHIVED: local timestamp did not match the exact applied Supabase migration version.
-- Do not run this file; the exact remote-versioned migration is in supabase/migrations/.
-- Re-apply the server-only privilege boundary after the temporary public compatibility migration.
-- Both application call sites use the server-only service-role client:
-- app/api/storefront-products/route.js and app/api/smart-search/route.js.
-- No browser/client route invokes this RPC directly.
ALTER FUNCTION public.get_verified_storefront_products(text, text, integer) SECURITY INVOKER;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  TO service_role;
