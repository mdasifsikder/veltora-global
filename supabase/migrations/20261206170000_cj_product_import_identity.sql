-- CJ product import metadata and idempotent external identity.
-- Imported products are created as drafts by the application; publishing remains a separate owner action.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS network_product_id text,
  ADD COLUMN IF NOT EXISTS network_advertiser_id text,
  ADD COLUMN IF NOT EXISTS network_catalog_id text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_affiliate_network_external_identity_key'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_affiliate_network_external_identity_key
      UNIQUE (affiliate_network, network_advertiser_id, network_product_id);
  END IF;
END $$;
