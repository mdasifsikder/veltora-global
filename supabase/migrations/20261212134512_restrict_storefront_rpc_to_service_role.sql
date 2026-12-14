
ALTER FUNCTION public.get_verified_storefront_products(text, text, integer) SECURITY INVOKER;
REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  TO service_role;
