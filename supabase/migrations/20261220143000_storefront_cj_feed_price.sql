-- Expose the original CJ feed listing price separately from a country-local price.
-- Feed prices keep the provider currency and are never converted or mislabeled as local checkout prices.
CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page_v2(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_before_created_at timestamptz DEFAULT NULL,
  p_before_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 48
)
RETURNS TABLE(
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
  market_verified_at timestamptz,
  feed_price numeric,
  feed_currency text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
SET statement_timeout TO '4s'
AS $function$
  SELECT
    p.id, p.title, p.description, p.category, p.image_url, p.partner_name,
    p.is_published, p.created_at,
    m.merchant_destination_url AS affiliate_url,
    m.checkout_url, m.checkout_embed_enabled,
    m.currency AS market_currency, m.local_price AS market_price,
    m.delivery_note AS market_delivery_note, m.verified_at AS market_verified_at,
    CASE WHEN p.supplier_price > 0 THEN p.supplier_price ELSE NULL END AS feed_price,
    p.currency AS feed_currency
  FROM public.products AS p
  INNER JOIN public.product_market_availability AS m ON m.product_id = p.id
  WHERE upper(btrim(coalesce(p_country_code, ''))) ~ '^[A-Z]{2}$'
    AND m.country_code = upper(btrim(p_country_code))
    AND p.is_published = true
    AND public.has_approved_advertiser_program(p.partner_name, p.affiliate_network)
    AND p.affiliate_url ~* '^https://'
    AND p.link_verified_at IS NOT NULL
    AND p.link_verified_at <= now()
    AND p.affiliate_url <> m.merchant_destination_url
    AND m.availability_status = 'available'
    AND coalesce(m.stock_status, 'unknown') <> 'out_of_stock'
    AND (coalesce(m.stock_status, 'unknown') IN ('unknown', 'not_provided')
      OR (m.stock_expires_at IS NOT NULL AND m.stock_expires_at > now()))
    AND m.currency ~ '^[A-Z]{3}
    AND m.merchant_destination_url ~* '^https://'
    AND m.evidence_url ~* '^https://'
    AND m.evidence_type IN ('merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')
    AND m.verified_at IS NOT NULL
    AND m.verified_at <= now()
    AND m.verified_at >= now() - interval '30 days'
    AND (m.expires_at IS NULL OR m.expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND (nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100)))
    AND (nullif(btrim(coalesce(p_category, '')), '') IS NULL
      OR regexp_split_to_array(coalesce(p.category, ''), '\\s*[>/]\\s*') @> ARRAY[btrim(p_category)])
    AND (
      (p_before_created_at IS NULL AND p_before_id IS NULL)
      OR (
        p_before_created_at IS NOT NULL AND p_before_id IS NOT NULL
        AND (coalesce(p.created_at, 'epoch'::timestamptz), p.id) < (p_before_created_at, p_before_id)
      )
    )
  ORDER BY coalesce(p.created_at, 'epoch'::timestamptz) DESC, p.id DESC
  LIMIT least(greatest(coalesce(p_limit, 48), 1), 101);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page_v2(text, text, text, timestamptz, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page_v2(text, text, text, timestamptz, uuid, integer) TO service_role;
COMMENT ON FUNCTION public.get_verified_storefront_products_page_v2(text, text, text, timestamptz, uuid, integer) IS
  'Verified storefront page with separate market-local price and original network feed listing price/currency.';

    AND m.merchant_destination_url ~* '^https://'
    AND m.evidence_url ~* '^https://'
    AND m.evidence_type IN ('merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')
    AND m.verified_at IS NOT NULL
    AND m.verified_at <= now()
    AND m.verified_at >= now() - interval '30 days'
    AND (m.expires_at IS NULL OR m.expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND (nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100)))
    AND (nullif(btrim(coalesce(p_category, '')), '') IS NULL
      OR lower(btrim(coalesce(p.category, ''))) = lower(btrim(p_category)))
    AND (
      (p_before_created_at IS NULL AND p_before_id IS NULL)
      OR (
        p_before_created_at IS NOT NULL AND p_before_id IS NOT NULL
        AND (coalesce(p.created_at, 'epoch'::timestamptz), p.id) < (p_before_created_at, p_before_id)
      )
    )
  ORDER BY coalesce(p.created_at, 'epoch'::timestamptz) DESC, p.id DESC
  LIMIT least(greatest(coalesce(p_limit, 48), 1), 101);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page_v2(text, text, text, timestamptz, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page_v2(text, text, text, timestamptz, uuid, integer) TO service_role;
COMMENT ON FUNCTION public.get_verified_storefront_products_page_v2(text, text, text, timestamptz, uuid, integer) IS
  'Verified storefront page with separate market-local price and original network feed listing price/currency.';
