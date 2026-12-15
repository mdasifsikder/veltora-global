-- Temporary compatibility for the currently published Netlify Production build.
-- The live storefront RPC returns only published products with current seller-backed
-- market evidence; it does not expose affiliate credentials or private account data.
-- Production still uses the public anon client. Keep authenticated/PUBLIC execution off.
ALTER FUNCTION public.get_verified_storefront_products(text, text, integer) SECURITY DEFINER;
REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  TO anon;
