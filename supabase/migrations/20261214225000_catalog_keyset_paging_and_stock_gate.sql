-- Add the provider stock fields explicitly. The live schema currently has these
-- fields from an earlier manual change; IF NOT EXISTS keeps fresh environments safe.
ALTER TABLE public.product_market_availability
  ADD COLUMN IF NOT EXISTS stock_status text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS stock_quantity integer,
  ADD COLUMN IF NOT EXISTS stock_source text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS stock_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS stock_expires_at timestamptz;

DO $constraints$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.product_market_availability'::regclass AND conname='product_market_availability_stock_status_check') THEN
    ALTER TABLE public.product_market_availability ADD CONSTRAINT product_market_availability_stock_status_check
      CHECK (stock_status IN ('unknown','in_stock','out_of_stock','backorder','preorder','limited_availability','not_provided'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.product_market_availability'::regclass AND conname='product_market_availability_stock_quantity_check') THEN
    ALTER TABLE public.product_market_availability ADD CONSTRAINT product_market_availability_stock_quantity_check
      CHECK (stock_quantity IS NULL OR stock_quantity >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.product_market_availability'::regclass AND conname='product_market_availability_stock_source_check') THEN
    ALTER TABLE public.product_market_availability ADD CONSTRAINT product_market_availability_stock_source_check
      CHECK (stock_source IN ('unknown','cj','impact','awin','merchant_api','manual'));
  END IF;
END
$constraints$;

COMMENT ON COLUMN public.product_market_availability.stock_status IS
  'Last provider-confirmed stock state for this product in this country.';
COMMENT ON COLUMN public.product_market_availability.stock_expires_at IS
  'Expiry of the latest provider stock observation; stale positive stock is not displayed.';

-- Cursor-based public catalog paging for large multi-market inventories.
-- Prepared on the release branch only; reconcile migration history before applying to any database.
CREATE INDEX IF NOT EXISTS products_published_created_id_idx
  ON public.products (created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS product_market_available_stock_idx
  ON public.product_market_availability (country_code, stock_status, stock_checked_at DESC, product_id)
  WHERE availability_status = 'available';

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
      OR regexp_split_to_array(coalesce(p.category, ''), '\\s*[>/]\\s*') @> ARRAY[btrim(p_category)])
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

CREATE INDEX IF NOT EXISTS products_category_path_idx
  ON public.products (category);

CREATE OR REPLACE FUNCTION public.get_verified_storefront_categories(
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
    WHERE upper(btrim(coalesce(p_country_code, ''))) ~ '^[A-Z]{2}
REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_verified_storefront_categories(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_categories(text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) IS
  'Keyset-paginated verified storefront catalog. A provider-confirmed out-of-stock item is hidden; it can reappear after a trusted stock sync changes stock_status and the country evidence remains current.';

      AND m.country_code = upper(btrim(p_country_code))
      AND p.is_published = true
      AND p.affiliate_url ~* '^https://'
      AND p.link_verified_at IS NOT NULL
      AND p.link_verified_at <= now()
      AND p.affiliate_url <> m.merchant_destination_url
      AND m.availability_status = 'available'
      AND coalesce(m.stock_status, 'unknown') <> 'out_of_stock'
      AND (coalesce(m.stock_status, 'unknown') IN ('unknown', 'not_provided')
        OR (m.stock_expires_at IS NOT NULL AND m.stock_expires_at > now()))
      AND m.currency ~ '^[A-Z]{3}
REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) IS
  'Keyset-paginated verified storefront catalog. A provider-confirmed out-of-stock item is hidden; it can reappear after a trusted stock sync changes stock_status and the country evidence remains current.';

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
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, integer, timestamptz, uuid, text) IS
  'Keyset-paginated verified storefront catalog. A provider-confirmed out-of-stock item is hidden; it can reappear after a trusted stock sync changes stock_status and the country evidence remains current.';
