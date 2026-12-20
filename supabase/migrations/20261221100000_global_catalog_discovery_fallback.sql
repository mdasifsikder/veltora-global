-- Global discovery is distinct from country-specific purchase eligibility.
-- Expose only approved, published product facts; never expose affiliate/checkout URLs.
CREATE OR REPLACE FUNCTION public.get_public_catalog_discovery_page_v1(p_limit integer DEFAULT 48)
RETURNS TABLE(id uuid,title text,description text,category text,image_url text,partner_name text,created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public','pg_temp'
SET statement_timeout TO '4s'
AS $function$
  SELECT p.id,p.title,p.description,p.category,p.image_url,p.partner_name,p.created_at
  FROM public.products p
  WHERE p.is_published = true
    AND public.has_approved_advertiser_program(p.partner_name,p.affiliate_network)
    AND p.affiliate_url ~* '^https://'
    AND p.link_verified_at IS NOT NULL
    AND p.link_verified_at <= now()
    AND nullif(btrim(coalesce(p.title,'')),'') IS NOT NULL
  ORDER BY p.created_at DESC,p.id DESC
  LIMIT least(greatest(coalesce(p_limit,48),1),100);
$function$;
REVOKE ALL ON FUNCTION public.get_public_catalog_discovery_page_v1(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_catalog_discovery_page_v1(integer) TO service_role;
COMMENT ON FUNCTION public.get_public_catalog_discovery_page_v1(integer) IS
'Global product discovery only. Returned products are not necessarily purchasable in the visitor country; no affiliate or checkout URLs are exposed.';
