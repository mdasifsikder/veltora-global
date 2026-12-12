-- Country-specific availability is a separate, evidence-backed record.
-- A network feed, advertiser headquarters country or feed currency alone never proves
-- that a product can be shipped to a shopper in a given country.

CREATE TABLE IF NOT EXISTS public.product_market_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  availability_status text NOT NULL DEFAULT 'unknown'
    CHECK (availability_status IN ('available', 'unavailable', 'unknown')),
  local_price numeric(14,2) CHECK (local_price IS NULL OR local_price >= 0),
  currency text NOT NULL DEFAULT '',
  merchant_destination_url text NOT NULL DEFAULT '',
  checkout_url text NOT NULL DEFAULT '',
  checkout_embed_enabled boolean NOT NULL DEFAULT false,
  delivery_note text NOT NULL DEFAULT '',
  evidence_url text NOT NULL DEFAULT '',
  evidence_type text NOT NULL DEFAULT 'unknown'
    CHECK (evidence_type IN ('unknown', 'merchant_page', 'merchant_api', 'merchant_terms', 'network_api', 'owner_verified')),
  verified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, country_code),
  CHECK (
    availability_status <> 'available'
    OR (
      merchant_destination_url ~* '^https://'
      AND evidence_url ~* '^https://'
      AND evidence_type <> 'unknown'
      AND verified_at IS NOT NULL
      AND currency ~ '^[A-Z]{3}$'
    )
  ),
  CHECK (checkout_embed_enabled = false OR checkout_url ~* '^https://')
);

CREATE INDEX IF NOT EXISTS product_market_availability_country_status_idx
  ON public.product_market_availability (country_code, availability_status, verified_at DESC);
CREATE INDEX IF NOT EXISTS product_market_availability_product_idx
  ON public.product_market_availability (product_id, country_code);

ALTER TABLE public.product_market_availability ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.product_market_availability FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  product_id, country_code, availability_status, local_price, currency,
  merchant_destination_url, checkout_url, checkout_embed_enabled, delivery_note,
  verified_at
) ON TABLE public.product_market_availability TO anon, authenticated;
GRANT ALL ON TABLE public.product_market_availability TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

DROP POLICY IF EXISTS "public_read_verified_product_market" ON public.product_market_availability;
CREATE POLICY "public_read_verified_product_market"
  ON public.product_market_availability
  FOR SELECT TO anon, authenticated
  USING (
    availability_status = 'available'
    AND verified_at IS NOT NULL
    AND verified_at <= now()
    AND verified_at >= now() - interval '30 days'
    AND (expires_at IS NULL OR expires_at > now())
    AND merchant_destination_url ~* '^https://'
    AND evidence_url ~* '^https://'
    AND EXISTS (
      SELECT 1
      FROM public.products AS p
      WHERE p.id = product_market_availability.product_id
        AND p.is_published = true
        AND p.affiliate_url ~* '^https://'
    )
  );

COMMENT ON TABLE public.product_market_availability IS
  'Per-country merchant delivery and product availability. Public storefront access is limited to recently verified available rows for published products.';
