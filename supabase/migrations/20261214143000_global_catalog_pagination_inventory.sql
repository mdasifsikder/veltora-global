-- Large-catalog pagination and provider-reported stock state.
-- Additive only: existing product/market rows and affiliate links are preserved.

CREATE TABLE IF NOT EXISTS public.product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.product_categories(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_categories_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*ALTER TABLE public.product_market_availability
  ADD COLUMN IF NOT EXISTS inventory_status text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS inventory_source text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS inventory_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS inventory_expires_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_inventory_status_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_inventory_status_check
      CHECK (inventory_status IN ('unknown', 'in_stock', 'out_of_stock'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_inventory_source_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_inventory_source_check
      CHECK (inventory_source IN ('manual', 'merchant_api', 'affiliate_network_api', 'merchant_webhook'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS products_published_category_created_id_idx
  ON public.products (category, created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS products_published_partner_created_id_idx
  ON public.products (partner_name, created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS product_market_country_available_inventory_idx
  ON public.product_market_availability (country_code, availability_status, inventory_status, verified_at DESC, product_id);

CREATE OR REPLACE FUNCTION public.normalize_catalog_category(p_category text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
  SELECT CASE
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('electronics','tech gadgets','technology','gadgets','computers','computer hardware','phones','mobile','audio','cameras') THEN 'Electronics'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('fashion','fashion & shirts','clothing','apparel','shirts','shoes','bags') THEN 'Fashion'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('home','home & lifestyle','home & kitchen','kitchen','furniture','decor','appliances') THEN 'Home & Kitchen'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('beauty','personal care','skincare','skin care','haircare','cosmetics') THEN 'Beauty & Personal Care'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('health','wellness','fitness','medical','healthcare') THEN 'Health & Wellness'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('sports','outdoors','camping','hiking','sports & outdoors') THEN 'Sports & Outdoors'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('toys','games','toys & games','gaming') THEN 'Toys & Games'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('books','book','ebooks','e-books','education') THEN 'Books'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('software','software & ai','computer sw','computer software','ai','saas','digital products') THEN 'Software & AI'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('automotive','auto','car','motorcycle','vehicle') THEN 'Automotive'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('grocery','groceries','food','beverages','pantry') THEN 'Grocery'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('office','school','stationery','office supplies') THEN 'Office & School'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('jewelry','jewellery','accessories','watches & luxury','watches','luxury') THEN 'Jewelry & Accessories'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('travel','luggage','suitcases','travel & luggage') THEN 'Travel & Luggage'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('pets','pet supplies','pet care') THEN 'Pet Supplies'
    ELSE coalesce(nullif(btrim(p_category), ''), 'Other')
  END;
$function$;


CREATE OR REPLACE FUNCTION public.catalog_category_slug(p_category text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
  SELECT trim(both '-' from regexp_replace(lower(btrim(coalesce(p_category, 'other'))), '[^a-z0-9]+', '-', 'g'));
$function$;

INSERT INTO public.product_categories (slug, name, sort_order)
VALUES
  ('electronics', 'Electronics', 10),
  ('fashion', 'Fashion', 20),
  ('home-kitchen', 'Home & Kitchen', 30),
  ('beauty-personal-care', 'Beauty & Personal Care', 40),
  ('health-wellness', 'Health & Wellness', 50),
  ('sports-outdoors', 'Sports & Outdoors', 60),
  ('toys-games', 'Toys & Games', 70),
  ('books', 'Books', 80),
  ('software-ai', 'Software & AI', 90),
  ('automotive', 'Automotive', 100),
  ('grocery', 'Grocery', 110),
  ('office-school', 'Office & School', 120),
  ('jewelry-accessories', 'Jewelry & Accessories', 130),
  ('travel-luggage', 'Travel & Luggage', 140),
  ('pet-supplies', 'Pet Supplies', 150),
  ('other', 'Other', 999)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.product_categories (slug, name)
SELECT DISTINCT
  public.catalog_category_slug(public.normalize_catalog_category(p.category)),
  public.normalize_catalog_category(p.category)
FROM public.products AS p
WHERE nullif(btrim(coalesce(p.category, '')), '') IS NOT NULL
ON CONFLICT (slug) DO NOTHING;

UPDATE public.products AS p
SET category = public.normalize_catalog_category(p.category),
    category_id = c.id
FROM public.product_categories AS c
WHERE c.slug = public.catalog_category_slug(public.normalize_catalog_category(p.category))
  AND (p.category_id IS DISTINCT FROM c.id OR p.category IS DISTINCT FROM public.normalize_catalog_category(p.category));

CREATE OR REPLACE FUNCTION public.sync_product_category_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  canonical_name text;
  category_slug text;
BEGIN
  canonical_name := public.normalize_catalog_category(NEW.category);
  category_slug := public.catalog_category_slug(canonical_name);
  INSERT INTO public.product_categories (slug, name)
  VALUES (category_slug, canonical_name)
  ON CONFLICT (slug) DO UPDATE SET updated_at = now()
  RETURNING id INTO NEW.category_id;
  NEW.category := canonical_name;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS products_sync_category_reference ON public.products;
CREATE TRIGGER products_sync_category_reference
BEFORE INSERT OR UPDATE OF category ON public.products
FOR EACH ROW EXECUTE FUNCTION public.sync_product_category_reference();

CREATE INDEX IF NOT EXISTS products_published_category_id_created_id_idx
  ON public.products (category_id, created_at DESC, id DESC)
  WHERE is_published = true;



CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_partner_name text DEFAULT NULL,
  p_sort text DEFAULT 'newest',
  p_cursor_created_at timestamptz DEFAULT NULL,
  p_cursor_id uuid DEFAULT NULL,
  p_cursor_title text DEFAULT NULL,
  p_limit integer DEFAULT 24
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
SET statement_timeout = '4s'
AS $function$
  SELECT
    p.id,
    p.title,
    p.description,
    coalesce(pc.name, public.normalize_catalog_category(p.category)) AS category,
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
  LEFT JOIN public.product_categories AS pc ON pc.id = p.category_id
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
    AND (m.inventory_status <> 'out_of_stock')
    AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND (nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100)))
    AND (nullif(btrim(coalesce(p_category, '')), '') IS NULL OR coalesce(pc.name, public.normalize_catalog_category(p.category)) = public.normalize_catalog_category(p_category))
    AND (nullif(btrim(coalesce(p_partner_name, '')), '') IS NULL OR p.partner_name = btrim(p_partner_name))
    AND (
      (p_sort = 'az' AND (
        p_cursor_title IS NULL OR (lower(p.title), p.id) > (lower(p_cursor_title), p_cursor_id)
      ))
      OR
      (p_sort <> 'az' AND (
        p_cursor_created_at IS NULL OR (coalesce(p.created_at, 'epoch'::timestamptz), p.id) < (p_cursor_created_at, p_cursor_id)
      ))
    )
  ORDER BY
    CASE WHEN p_sort = 'az' THEN lower(p.title) END ASC NULLS LAST,
    CASE WHEN p_sort <> 'az' THEN p.created_at END DESC NULLS LAST,
    CASE WHEN p_sort = 'az' THEN p.id END ASC,
    CASE WHEN p_sort <> 'az' THEN p.id END DESC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 49);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_facets(p_country_code text)
RETURNS TABLE(categories text[], partners text[])
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  WITH eligible AS (
    SELECT
      coalesce(pc.name, public.normalize_catalog_category(p.category)) AS category,
      coalesce(nullif(btrim(p.partner_name), ''), 'Partner seller') AS partner_name
    FROM public.products AS p
    INNER JOIN public.product_market_availability AS m ON m.product_id = p.id
    LEFT JOIN public.product_categories AS pc ON pc.id = p.category_id
    WHERE upper(btrim(coalesce(p_country_code, ''))) ~ '^[A-Z]{2}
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
      AND m.inventory_status <> 'out_of_stock'
      AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
  ), category_rows AS (
    SELECT category, count(*) AS total FROM eligible GROUP BY category
  ), partner_rows AS (
    SELECT partner_name, count(*) AS total FROM eligible GROUP BY partner_name
  )
  SELECT
    coalesce((SELECT array_agg(category ORDER BY category) FROM (SELECT category FROM category_rows ORDER BY total DESC, category LIMIT 100) c), ARRAY[]::text[]),
    coalesce((SELECT array_agg(partner_name ORDER BY partner_name) FROM (SELECT partner_name FROM partner_rows ORDER BY total DESC, partner_name LIMIT 200) p), ARRAY[]::text[]);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_facets(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_facets(text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer) IS
  'Keyset-paginated global storefront catalog. Returns only published products with verified affiliate tracking and current country-specific merchant evidence; explicit provider-reported out-of-stock items are excluded.';
COMMENT ON FUNCTION public.get_verified_storefront_facets(text) IS
  'Returns category and seller filters for the currently eligible country-specific storefront catalog.';
COMMENT ON COLUMN public.product_market_availability.inventory_status IS
  'Provider-reported inventory state. Out-of-stock hides a product immediately; in-stock state is time-bounded. Unknown never proves stock.';
),
  CONSTRAINT product_categories_name_check CHECK (length(btrim(name)) BETWEEN 1 AND 100)
);

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category_id uuid;

DO $
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.products'::regclass
      AND conname = 'products_category_id_fkey'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_category_id_fkey
      FOREIGN KEY (category_id) REFERENCES public.product_categories(id) ON DELETE SET NULL;
  END IF;
END
$;

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.product_categories FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_categories TO service_role;
CREATE INDEX IF NOT EXISTS product_categories_parent_active_sort_idx
  ON public.product_categories (parent_id, is_active, sort_order, name);

ALTER TABLE public.product_market_availability
  ADD COLUMN IF NOT EXISTS inventory_status text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS inventory_source text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS inventory_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS inventory_expires_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_inventory_status_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_inventory_status_check
      CHECK (inventory_status IN ('unknown', 'in_stock', 'out_of_stock'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_inventory_source_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_inventory_source_check
      CHECK (inventory_source IN ('manual', 'merchant_api', 'affiliate_network_api', 'merchant_webhook'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS products_published_category_created_id_idx
  ON public.products (category, created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS products_published_partner_created_id_idx
  ON public.products (partner_name, created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS product_market_country_available_inventory_idx
  ON public.product_market_availability (country_code, availability_status, inventory_status, verified_at DESC, product_id);

CREATE OR REPLACE FUNCTION public.normalize_catalog_category(p_category text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
  SELECT CASE
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('electronics','tech gadgets','technology','gadgets','computers','computer hardware','phones','mobile','audio','cameras') THEN 'Electronics'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('fashion','fashion & shirts','clothing','apparel','shirts','shoes','bags') THEN 'Fashion'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('home','home & lifestyle','home & kitchen','kitchen','furniture','decor','appliances') THEN 'Home & Kitchen'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('beauty','personal care','skincare','skin care','haircare','cosmetics') THEN 'Beauty & Personal Care'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('health','wellness','fitness','medical','healthcare') THEN 'Health & Wellness'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('sports','outdoors','camping','hiking','sports & outdoors') THEN 'Sports & Outdoors'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('toys','games','toys & games','gaming') THEN 'Toys & Games'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('books','book','ebooks','e-books','education') THEN 'Books'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('software','software & ai','computer sw','computer software','ai','saas','digital products') THEN 'Software & AI'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('automotive','auto','car','motorcycle','vehicle') THEN 'Automotive'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('grocery','groceries','food','beverages','pantry') THEN 'Grocery'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('office','school','stationery','office supplies') THEN 'Office & School'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('jewelry','jewellery','accessories','watches & luxury','watches','luxury') THEN 'Jewelry & Accessories'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('travel','luggage','suitcases','travel & luggage') THEN 'Travel & Luggage'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('pets','pet supplies','pet care') THEN 'Pet Supplies'
    ELSE coalesce(nullif(btrim(p_category), ''), 'Other')
  END;
$function$;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_partner_name text DEFAULT NULL,
  p_sort text DEFAULT 'newest',
  p_cursor_created_at timestamptz DEFAULT NULL,
  p_cursor_id uuid DEFAULT NULL,
  p_cursor_title text DEFAULT NULL,
  p_limit integer DEFAULT 24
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
SET statement_timeout = '4s'
AS $function$
  SELECT
    p.id,
    p.title,
    p.description,
    public.normalize_catalog_category(p.category) AS category,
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
    AND (m.inventory_status <> 'out_of_stock')
    AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND (nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100)))
    AND (nullif(btrim(coalesce(p_category, '')), '') IS NULL OR public.normalize_catalog_category(p.category) = public.normalize_catalog_category(p_category))
    AND (nullif(btrim(coalesce(p_partner_name, '')), '') IS NULL OR p.partner_name = btrim(p_partner_name))
    AND (
      (p_sort = 'az' AND (
        p_cursor_title IS NULL OR (lower(p.title), p.id) > (lower(p_cursor_title), p_cursor_id)
      ))
      OR
      (p_sort <> 'az' AND (
        p_cursor_created_at IS NULL OR (coalesce(p.created_at, 'epoch'::timestamptz), p.id) < (p_cursor_created_at, p_cursor_id)
      ))
    )
  ORDER BY
    CASE WHEN p_sort = 'az' THEN lower(p.title) END ASC NULLS LAST,
    CASE WHEN p_sort <> 'az' THEN p.created_at END DESC NULLS LAST,
    CASE WHEN p_sort = 'az' THEN p.id END ASC,
    CASE WHEN p_sort <> 'az' THEN p.id END DESC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 49);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_facets(p_country_code text)
RETURNS TABLE(categories text[], partners text[])
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  WITH eligible AS (
    SELECT
      public.normalize_catalog_category(p.category) AS category,
      coalesce(nullif(btrim(p.partner_name), ''), 'Partner seller') AS partner_name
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
      AND m.inventory_status <> 'out_of_stock'
      AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
  ), category_rows AS (
    SELECT category, count(*) AS total FROM eligible GROUP BY category
  ), partner_rows AS (
    SELECT partner_name, count(*) AS total FROM eligible GROUP BY partner_name
  )
  SELECT
    coalesce((SELECT array_agg(category ORDER BY category) FROM (SELECT category FROM category_rows ORDER BY total DESC, category LIMIT 100) c), ARRAY[]::text[]),
    coalesce((SELECT array_agg(partner_name ORDER BY partner_name) FROM (SELECT partner_name FROM partner_rows ORDER BY total DESC, partner_name LIMIT 200) p), ARRAY[]::text[]);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_facets(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_facets(text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer) IS
  'Keyset-paginated global storefront catalog. Returns only published products with verified affiliate tracking and current country-specific merchant evidence; explicit provider-reported out-of-stock items are excluded.';
COMMENT ON FUNCTION public.get_verified_storefront_facets(text) IS
  'Returns category and seller filters for the currently eligible country-specific storefront catalog.';
COMMENT ON COLUMN public.product_market_availability.inventory_status IS
  'Provider-reported inventory state. Out-of-stock hides a product immediately; in-stock state is time-bounded. Unknown never proves stock.';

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
      AND m.inventory_status <> 'out_of_stock'
      AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
  ), category_rows AS (
    SELECT category, count(*) AS total FROM eligible GROUP BY category
  ), partner_rows AS (
    SELECT partner_name, count(*) AS total FROM eligible GROUP BY partner_name
  )
  SELECT
    coalesce((SELECT array_agg(category ORDER BY category) FROM (SELECT category FROM category_rows ORDER BY total DESC, category LIMIT 100) c), ARRAY[]::text[]),
    coalesce((SELECT array_agg(partner_name ORDER BY partner_name) FROM (SELECT partner_name FROM partner_rows ORDER BY total DESC, partner_name LIMIT 200) p), ARRAY[]::text[]);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_facets(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_facets(text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer) IS
  'Keyset-paginated global storefront catalog. Returns only published products with verified affiliate tracking and current country-specific merchant evidence; explicit provider-reported out-of-stock items are excluded.';
COMMENT ON FUNCTION public.get_verified_storefront_facets(text) IS
  'Returns category and seller filters for the currently eligible country-specific storefront catalog.';
COMMENT ON COLUMN public.product_market_availability.inventory_status IS
  'Provider-reported inventory state. Out-of-stock hides a product immediately; in-stock state is time-bounded. Unknown never proves stock.';
),
  CONSTRAINT product_categories_name_check CHECK (length(btrim(name)) BETWEEN 1 AND 100)
);

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category_id uuid;

DO $
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.products'::regclass
      AND conname = 'products_category_id_fkey'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_category_id_fkey
      FOREIGN KEY (category_id) REFERENCES public.product_categories(id) ON DELETE SET NULL;
  END IF;
END
$;

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.product_categories FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_categories TO service_role;
CREATE INDEX IF NOT EXISTS product_categories_parent_active_sort_idx
  ON public.product_categories (parent_id, is_active, sort_order, name);

ALTER TABLE public.product_market_availability
  ADD COLUMN IF NOT EXISTS inventory_status text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS inventory_source text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS inventory_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS inventory_expires_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_inventory_status_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_inventory_status_check
      CHECK (inventory_status IN ('unknown', 'in_stock', 'out_of_stock'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.product_market_availability'::regclass
      AND conname = 'product_market_inventory_source_check'
  ) THEN
    ALTER TABLE public.product_market_availability
      ADD CONSTRAINT product_market_inventory_source_check
      CHECK (inventory_source IN ('manual', 'merchant_api', 'affiliate_network_api', 'merchant_webhook'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS products_published_category_created_id_idx
  ON public.products (category, created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS products_published_partner_created_id_idx
  ON public.products (partner_name, created_at DESC, id DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS product_market_country_available_inventory_idx
  ON public.product_market_availability (country_code, availability_status, inventory_status, verified_at DESC, product_id);

CREATE OR REPLACE FUNCTION public.normalize_catalog_category(p_category text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
  SELECT CASE
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('electronics','tech gadgets','technology','gadgets','computers','computer hardware','phones','mobile','audio','cameras') THEN 'Electronics'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('fashion','fashion & shirts','clothing','apparel','shirts','shoes','bags') THEN 'Fashion'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('home','home & lifestyle','home & kitchen','kitchen','furniture','decor','appliances') THEN 'Home & Kitchen'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('beauty','personal care','skincare','skin care','haircare','cosmetics') THEN 'Beauty & Personal Care'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('health','wellness','fitness','medical','healthcare') THEN 'Health & Wellness'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('sports','outdoors','camping','hiking','sports & outdoors') THEN 'Sports & Outdoors'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('toys','games','toys & games','gaming') THEN 'Toys & Games'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('books','book','ebooks','e-books','education') THEN 'Books'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('software','software & ai','computer sw','computer software','ai','saas','digital products') THEN 'Software & AI'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('automotive','auto','car','motorcycle','vehicle') THEN 'Automotive'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('grocery','groceries','food','beverages','pantry') THEN 'Grocery'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('office','school','stationery','office supplies') THEN 'Office & School'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('jewelry','jewellery','accessories','watches & luxury','watches','luxury') THEN 'Jewelry & Accessories'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('travel','luggage','suitcases','travel & luggage') THEN 'Travel & Luggage'
    WHEN lower(btrim(coalesce(p_category, ''))) IN ('pets','pet supplies','pet care') THEN 'Pet Supplies'
    ELSE coalesce(nullif(btrim(p_category), ''), 'Other')
  END;
$function$;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_products_page(
  p_country_code text,
  p_query text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_partner_name text DEFAULT NULL,
  p_sort text DEFAULT 'newest',
  p_cursor_created_at timestamptz DEFAULT NULL,
  p_cursor_id uuid DEFAULT NULL,
  p_cursor_title text DEFAULT NULL,
  p_limit integer DEFAULT 24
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
SET statement_timeout = '4s'
AS $function$
  SELECT
    p.id,
    p.title,
    p.description,
    public.normalize_catalog_category(p.category) AS category,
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
    AND (m.inventory_status <> 'out_of_stock')
    AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
    AND (m.checkout_embed_enabled = false OR m.checkout_url ~* '^https://')
    AND (nullif(btrim(coalesce(p_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('simple', left(btrim(p_query), 100)))
    AND (nullif(btrim(coalesce(p_category, '')), '') IS NULL OR public.normalize_catalog_category(p.category) = public.normalize_catalog_category(p_category))
    AND (nullif(btrim(coalesce(p_partner_name, '')), '') IS NULL OR p.partner_name = btrim(p_partner_name))
    AND (
      (p_sort = 'az' AND (
        p_cursor_title IS NULL OR (lower(p.title), p.id) > (lower(p_cursor_title), p_cursor_id)
      ))
      OR
      (p_sort <> 'az' AND (
        p_cursor_created_at IS NULL OR (coalesce(p.created_at, 'epoch'::timestamptz), p.id) < (p_cursor_created_at, p_cursor_id)
      ))
    )
  ORDER BY
    CASE WHEN p_sort = 'az' THEN lower(p.title) END ASC NULLS LAST,
    CASE WHEN p_sort <> 'az' THEN p.created_at END DESC NULLS LAST,
    CASE WHEN p_sort = 'az' THEN p.id END ASC,
    CASE WHEN p_sort <> 'az' THEN p.id END DESC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 49);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION public.get_verified_storefront_facets(p_country_code text)
RETURNS TABLE(categories text[], partners text[])
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET statement_timeout = '4s'
AS $function$
  WITH eligible AS (
    SELECT
      public.normalize_catalog_category(p.category) AS category,
      coalesce(nullif(btrim(p.partner_name), ''), 'Partner seller') AS partner_name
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
      AND m.inventory_status <> 'out_of_stock'
      AND (m.inventory_status <> 'in_stock' OR m.inventory_expires_at IS NULL OR m.inventory_expires_at > now())
  ), category_rows AS (
    SELECT category, count(*) AS total FROM eligible GROUP BY category
  ), partner_rows AS (
    SELECT partner_name, count(*) AS total FROM eligible GROUP BY partner_name
  )
  SELECT
    coalesce((SELECT array_agg(category ORDER BY category) FROM (SELECT category FROM category_rows ORDER BY total DESC, category LIMIT 100) c), ARRAY[]::text[]),
    coalesce((SELECT array_agg(partner_name ORDER BY partner_name) FROM (SELECT partner_name FROM partner_rows ORDER BY total DESC, partner_name LIMIT 200) p), ARRAY[]::text[]);
$function$;

REVOKE ALL ON FUNCTION public.get_verified_storefront_facets(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_storefront_facets(text) TO service_role;

COMMENT ON FUNCTION public.get_verified_storefront_products_page(text, text, text, text, text, timestamptz, uuid, text, integer) IS
  'Keyset-paginated global storefront catalog. Returns only published products with verified affiliate tracking and current country-specific merchant evidence; explicit provider-reported out-of-stock items are excluded.';
COMMENT ON FUNCTION public.get_verified_storefront_facets(text) IS
  'Returns category and seller filters for the currently eligible country-specific storefront catalog.';
COMMENT ON COLUMN public.product_market_availability.inventory_status IS
  'Provider-reported inventory state. Out-of-stock hides a product immediately; in-stock state is time-bounded. Unknown never proves stock.';
