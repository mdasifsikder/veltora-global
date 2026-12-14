-- Scale the verified storefront catalog with database-side keyset pagination.
-- Public Data API access remains revoked; only the server-side service role can execute these RPCs.

CREATE INDEX IF NOT EXISTS products_published_created_id_idx
  ON public.products (created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS product_market_available_country_product_idx
  ON public.product_market_availability (country_code, product_id)
  WHERE availability_status = 'available';

CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_after_created_at timestamptz DEFAULT NULL,
  p_after_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 48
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
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '5s'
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
    AND (
      nullif(btrim(coalesce(p_category, '')), '') IS NULL
      OR lower(btrim(coalesce(p.category, ''))) = lower(btrim(p_category))
    )
    AND (
      p_after_created_at IS NULL
      OR p_after_id IS NULL
      OR (p.created_at, p.id) < (p_after_created_at, p_after_id)
    )
  ORDER BY p.created_at DESC, p.id DESC
  LIMIT least(greatest(coalesce(p_limit, 48), 1), 61);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_categories(
  p_country_code text
)
RETURNS TABLE (category text, product_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '5s'
AS $function$
  SELECT btrim(p.category) AS category, count(*)::bigint AS product_count
  FROM public.products AS p
  INNER JOIN public.product_market_availability AS m ON m.product_id = p.id
  WHERE upper(btrim(coalesce(p_country_code, ''))) ~ '^[A-Z]{2}$'
    AND m.country_code = upper(btrim(p_country_code))
    AND p.is_published = true
    AND nullif(btrim(coalesce(p.category, '')), '') IS NOT NULL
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
  GROUP BY btrim(p.category)
  ORDER BY lower(btrim(p.category));
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_categories(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_categories(text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer) IS
  'Server-only, country-specific verified affiliate catalog with keyset pagination. Only current evidence-backed available products are returned.';
COMMENT ON FUNCTION public.get_verified_storefront_categories(text) IS
  'Server-only category aggregation over currently visible verified products for one country.';
