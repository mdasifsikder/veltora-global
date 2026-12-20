-- Require advertiser-level approval in every public catalog surface.
-- Publisher-network approval alone is not evidence of acceptance into a merchant programme.
CREATE OR REPLACE FUNCTION public.has_approved_advertiser_program(
  p_partner_name text,
  p_affiliate_network text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.affiliate_partners AS ap
    WHERE lower(btrim(coalesce(ap.name, ''))) = lower(btrim(coalesce(p_partner_name, '')))
      AND ap.active = true
      AND ap.program_status = 'approved'
      AND (
        (ap.source_type = 'direct' AND ap.network_account_id IS NULL)
        OR (
          ap.source_type = 'network'
          AND ap.network_account_id IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM public.affiliate_network_accounts AS na
            WHERE na.id = ap.network_account_id
              AND na.status = 'approved'
              AND na.enabled = true
              AND regexp_replace(regexp_replace(lower(coalesce(na.network_key, '')), '[^a-z0-9]', '', 'g'), 'affiliate$', '')
                = regexp_replace(regexp_replace(lower(coalesce(p_affiliate_network, '')), '[^a-z0-9]', '', 'g'), 'affiliate$', '')
          )
        )
      )
  );
$function$;

REVOKE ALL ON FUNCTION public.has_approved_advertiser_program(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_approved_advertiser_program(text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_products(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 1000
)
RETURNS TABLE (
  id uuid, title text, description text, category text, image_url text,
  partner_name text, is_published boolean, created_at timestamptz,
  affiliate_url text, checkout_url text, checkout_embed_enabled boolean,
  market_currency text, market_price numeric, market_delivery_note text,
  market_verified_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  SELECT p.id, p.title, p.description, p.category, p.image_url, p.partner_name,
    p.is_published, p.created_at, m.merchant_destination_url, m.checkout_url,
    m.checkout_embed_enabled, m.currency, m.local_price, m.delivery_note, m.verified_at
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
    AND m.currency ~ '^[A-Z]{3}$'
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
  ORDER BY p.created_at DESC, p.id DESC
  LIMIT least(greatest(coalesce(p_limit, 1000), 1), 1000);
$function$;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 25,
  p_after_created_at timestamptz DEFAULT NULL,
  p_after_id uuid DEFAULT NULL,
  p_category text DEFAULT NULL
)
RETURNS TABLE (
  id uuid, title text, description text, category text, image_url text,
  partner_name text, is_published boolean, created_at timestamptz,
  affiliate_url text, checkout_url text, checkout_embed_enabled boolean,
  market_currency text, market_price numeric, market_delivery_note text,
  market_verified_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  SELECT p.id, p.title, p.description, p.category, p.image_url, p.partner_name,
    p.is_published, p.created_at, m.merchant_destination_url, m.checkout_url,
    m.checkout_embed_enabled, m.currency, m.local_price, m.delivery_note, m.verified_at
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
    AND m.currency ~ '^[A-Z]{3}$'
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
      OR regexp_split_to_array(coalesce(p.category, ''), '\s*[>/]\s*') @> ARRAY[btrim(p_category)])
    AND (
      (p_after_created_at IS NULL AND p_after_id IS NULL)
      OR (
        p_after_created_at IS NOT NULL AND p_after_id IS NOT NULL
        AND (p.created_at, p.id) < (p_after_created_at, p_after_id)
      )
    )
  ORDER BY p.created_at DESC, p.id DESC
  LIMIT least(greatest(coalesce(p_limit, 25), 1), 100);
$function$;

-- Match the named-argument signature used by /api/storefront-products.
CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_before_created_at timestamptz DEFAULT NULL,
  p_before_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 48
)
RETURNS TABLE (
  id uuid, title text, description text, category text, image_url text,
  partner_name text, is_published boolean, created_at timestamptz,
  affiliate_url text, checkout_url text, checkout_embed_enabled boolean,
  market_currency text, market_price numeric, market_delivery_note text,
  market_verified_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  SELECT p.id, p.title, p.description, p.category, p.image_url, p.partner_name,
    p.is_published, p.created_at, m.merchant_destination_url, m.checkout_url,
    m.checkout_embed_enabled, m.currency, m.local_price, m.delivery_note, m.verified_at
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
    AND m.currency ~ '^[A-Z]{3}$'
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
      OR regexp_split_to_array(coalesce(p.category, ''), '\s*[>/]\s*') @> ARRAY[btrim(p_category)])
    AND (
      (p_before_created_at IS NULL AND p_before_id IS NULL)
      OR (
        p_before_created_at IS NOT NULL AND p_before_id IS NOT NULL
        AND (p.created_at, p.id) < (p_before_created_at, p_before_id)
      )
    )
  ORDER BY p.created_at DESC, p.id DESC
  LIMIT least(greatest(coalesce(p_limit, 48), 1), 101);
$function$;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_categories_v2(
  p_country_code text
)
RETURNS TABLE (category_path text, product_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  WITH eligible AS (
    SELECT p.id, p.category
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
      AND m.currency ~ '^[A-Z]{3}$'
      AND m.merchant_destination_url ~* '^https://'
      AND m.evidence_url ~* '^https://'
      AND m.evidence_type IN ('merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')
      AND m.verified_at IS NOT NULL
      AND m.verified_at <= now()
      AND m.verified_at >= now() - interval '30 days'
      AND (m.expires_at IS NULL OR m.expires_at > now())
      AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
  ),
  category_segments AS (
    SELECT eligible.id,
      array_to_string(parts.parts[1:levels.level], ' > ') AS category_path
    FROM eligible
    CROSS JOIN LATERAL (
      SELECT regexp_split_to_array(btrim(coalesce(eligible.category, '')), '\s*>\s*') AS parts
    ) AS parts
    CROSS JOIN LATERAL generate_series(1, cardinality(parts.parts)) AS levels(level)
  )
  SELECT category_segments.category_path, count(DISTINCT category_segments.id)::bigint
  FROM category_segments
  WHERE btrim(category_segments.category_path) <> ''
    AND lower(btrim(category_segments.category_path)) <> 'other'
  GROUP BY category_segments.category_path
  ORDER BY category_segments.category_path
  LIMIT 500;
$function$;
REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_verified_storefront_categories_v2(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_categories_v2(text) TO service_role;
