-- Veltora is an affiliate-only business. Production data was audited before this
-- migration: all 53 existing product rows have mode='affiliate' and none is NULL.
-- Prevent future writes from silently reverting to the legacy dropshipping model.
ALTER TABLE public.products
  ALTER COLUMN mode SET DEFAULT 'affiliate',
  ALTER COLUMN mode SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.products'::regclass
      AND conname = 'products_affiliate_only_mode_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_affiliate_only_mode_check
      CHECK (mode = 'affiliate');
  END IF;
END
$$;
