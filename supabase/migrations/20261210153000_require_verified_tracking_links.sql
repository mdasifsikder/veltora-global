-- Keep storefront visibility aligned with the outbound affiliate redirect gate.
-- A product must have a real, time-valid network tracking URL before it is discoverable.
CREATE OR REPLACE FUNCTION public.get_verified_storefront_products(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 1000
)
RETURNS TABLE (
  id uuid,
  title text,
  description text,
  category text,
  image_url text,
  partner_name text,
  is_published boolean,
  created_at timestamptz,
  affiliate_url text,
  checkout_url text,
  checkout_embed_enabled boolean,
  market_currency text,
  market_price numeric,
  market_delivery_note text,
  market_verified_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  SELECT
    p.id,
    p.title,
    p.description,
    p.category,
    p.image_url,
    p.partner_name,
    p.is_published,
    p.created_at,
    m.merchant_destination_url AS affiliate_url,
    m.checkout_url,
    m.checkout_embed_enabled,
    m.currency AS market_currency,
    m.local_price AS market_price,
    m.delivery_note AS market_delivery_note,
    m.verified_at AS market_verified_at
  FROM public.products AS p
  INNER JOIN public.product_market_availability AS m
    ON m.product_id = p.id
  WHERE upper(btrim(coalesce(p_country_code, ''))) ~ '^[A-Z]{2}$'
    AND m.country_code = upper(btrim(p_country_code))
    AND p.is_published = true
    AND p.affiliate_url ~* '^https://'
    AND p.link_verified_at IS NOT NULL
    AND p.link_verified_at <= now()
    AND p.affiliate_url <> m.merchant_destination_url
    AND m.availability_status = 'available'
    AND m.currency ~ '^[A-Z]{3}$'
    AND m.merchant_destination_url ~* '^https://'
    AND m.evidence_url ~* '^https://'
    AND m.evidence_type IN ('merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')
    AND m.verified_at IS NOT NULL
    AND m.verified_at <= now()
    AND m.verified_at >= now() - interval '30 days'
    AND (m.expires_at IS NULL OR m.expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND (
      nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100))
    )
  ORDER BY p.created_at DESC, m.verified_at DESC
  LIMIT least(greatest(coalesce(p_limit, 1000), 1), 1000);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer)
  TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products(text, text, integer) IS
  'Returns only published products with a verified HTTPS affiliate tracking URL distinct from the HTTPS merchant destination and current country-specific merchant availability evidence.';
