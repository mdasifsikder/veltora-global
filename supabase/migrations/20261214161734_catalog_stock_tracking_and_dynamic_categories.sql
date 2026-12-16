-- Evidence-backed stock tracking and country-specific dynamic category facets.
-- All new RPCs are invoker-only and executable only by the server service role.

ALTER TABLE public.product_market_availability
  ADD COLUMN IF NOT EXISTS stock_status text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS stock_quantity integer,
  ADD COLUMN IF NOT EXISTS stock_source text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS stock_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS stock_expires_at timestamptz;

DO $constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_availability_stock_status_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_availability_stock_status_check
      CHECK (stock_status IN ('unknown', 'in_stock', 'out_of_stock', 'backorder', 'preorder', 'limited_availability', 'not_provided'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_availability_stock_quantity_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_availability_stock_quantity_check
      CHECK (stock_quantity IS NULL OR stock_quantity >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_availability_stock_source_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_availability_stock_source_check
      CHECK (stock_source IN ('unknown', 'cj', 'impact', 'awin', 'merchant_api', 'manual'));
  END IF;
END
$constraints$;

CREATE INDEX IF NOT EXISTS product_market_availability_stock_freshness_idx
  ON public.product_market_availability (country_code, stock_status, stock_checked_at DESC);

CREATE OR REPLACE FUNCTION public.apply_product_market_stock_update(
  p_product_id uuid,
  p_country_code text,
  p_stock_status text,
  p_stock_quantity integer DEFAULT NULL,
  p_stock_source text DEFAULT 'unknown',
  p_checked_at timestamptz DEFAULT now(),
  p_expires_at timestamptz DEFAULT now() + interval '24 hours'
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
SET statement_timeout TO '4s'
AS $function$
BEGIN
  IF p_product_id IS NULL
    OR upper(btrim(coalesce(p_country_code, ''))) !~ '^[A-Z]{2}$'
    OR p_stock_status NOT IN ('unknown', 'in_stock', 'out_of_stock', 'backorder', 'preorder', 'limited_availability', 'not_provided')
    OR p_stock_source NOT IN ('unknown', 'cj', 'impact', 'awin', 'merchant_api', 'manual')
    OR (p_stock_quantity IS NOT NULL AND p_stock_quantity < 0)
    OR p_checked_at IS NULL
    OR p_checked_at > now() + interval '5 minutes'
    OR p_expires_at IS NULL
    OR p_expires_at <= p_checked_at
  THEN
    RAISE EXCEPTION 'Invalid stock update payload.';
  END IF;

  UPDATE public.product_market_availability
  SET stock_status = p_stock_status,
      stock_quantity = p_stock_quantity,
      stock_source = p_stock_source,
      stock_checked_at = p_checked_at,
      stock_expires_at = p_expires_at,
      updated_at = now()
  WHERE product_id = p_product_id
    AND country_code = upper(btrim(p_country_code));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No market-availability record exists for this product and country.';
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_product_market_stock_update(uuid, text, text, integer, text, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_product_market_stock_update(uuid, text, text, integer, text, timestamptz, timestamptz) TO service_role;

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
SET search_path TO 'public', 'pg_temp'
SET statement_timeout TO '4s'
AS $function$
  SELECT
    p.id, p.title, p.description, p.category, p.image_url, p.partner_name,
    p.is_published, p.created_at,
    m.merchant_destination_url AS affiliate_url,
    m.checkout_url, m.checkout_embed_enabled,
    m.currency AS market_currency, m.local_price AS market_price,
    m.delivery_note AS market_delivery_note, m.verified_at AS market_verified_at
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
    AND m.currency ~ '^[A-Z]{3}$'
    AND m.merchant_destination_url ~* '^https://'
    AND m.evidence_url ~* '^https://'
    AND m.evidence_type IN ('merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')
    AND m.verified_at IS NOT NULL
    AND m.verified_at <= now()
    AND m.verified_at >= now() - interval '30 days'
    AND (m.expires_at IS NULL OR m.expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND m.stock_status <> 'out_of_stock'
    AND (
      m.stock_status NOT IN ('in_stock', 'limited_availability', 'backorder', 'preorder')
      OR (
        m.stock_checked_at IS NOT NULL
        AND m.stock_checked_at >= now() - interval '24 hours'
        AND m.stock_expires_at > now()
      )
    )
    AND (
      nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100))
    )
  ORDER BY p.created_at DESC, m.verified_at DESC
  LIMIT least(greatest(coalesce(p_limit, 1000), 1), 1000);
$function$;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_before_created_at timestamptz DEFAULT NULL,
  p_before_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 48
)
RETURNS TABLE(
  id uuid, title text, description text, category text, image_url text,
  partner_name text, is_published boolean, created_at timestamptz,
  affiliate_url text, checkout_url text, checkout_embed_enabled boolean,
  market_currency text, market_price numeric, market_delivery_note text,
  market_verified_at timestamptz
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
    m.delivery_note AS market_delivery_note, m.verified_at AS market_verified_at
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
    AND m.currency ~ '^[A-Z]{3}$'
    AND m.merchant_destination_url ~* '^https://'
    AND m.evidence_url ~* '^https://'
    AND m.evidence_type IN ('merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')
    AND m.verified_at IS NOT NULL
    AND m.verified_at <= now()
    AND m.verified_at >= now() - interval '30 days'
    AND (m.expires_at IS NULL OR m.expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND m.stock_status <> 'out_of_stock'
    AND (
      m.stock_status NOT IN ('in_stock', 'limited_availability', 'backorder', 'preorder')
      OR (
        m.stock_checked_at IS NOT NULL
        AND m.stock_checked_at >= now() - interval '24 hours'
        AND m.stock_expires_at > now()
      )
    )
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

CREATE OR REPLACE FUNCTION public.get_verified_storefront_categories(p_country_code text)
RETURNS TABLE(category text, product_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
SET statement_timeout TO '4s'
AS $function$
  SELECT btrim(p.category) AS category, count(*) AS product_count
  FROM public.products AS p
  INNER JOIN public.product_market_availability AS m ON m.product_id = p.id
  WHERE upper(btrim(coalesce(p_country_code, ''))) ~ '^[A-Z]{2}$'
    AND m.country_code = upper(btrim(p_country_code))
    AND nullif(btrim(coalesce(p.category, '')), '') IS NOT NULL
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
    AND m.stock_status <> 'out_of_stock'
    AND (
      m.stock_status NOT IN ('in_stock', 'limited_availability', 'backorder', 'preorder')
      OR (
        m.stock_checked_at IS NOT NULL
        AND m.stock_checked_at >= now() - interval '24 hours'
        AND m.stock_expires_at > now()
      )
    )
  GROUP BY btrim(p.category)
  ORDER BY count(*) DESC, btrim(p.category) ASC
  LIMIT 500;
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products(text, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, text, timestamptz, uuid, integer) TO service_role;
REVOKE ALL ON FUNCTION public.get_verified_storefront_categories(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_categories(text) TO service_role;

COMMENT ON COLUMN public.product_market_availability.stock_status IS
  'Last provider-confirmed stock state for this product in this country. Out-of-stock is excluded from storefront results; fresh in-stock/limited/backorder/preorder states expire after their provider freshness window.';
COMMENT ON FUNCTION public.apply_product_market_stock_update(uuid, text, text, integer, text, timestamptz, timestamptz) IS
  'Server-only, validated stock update. A subsequent provider feed can restore the item by writing a fresh in_stock state.';

