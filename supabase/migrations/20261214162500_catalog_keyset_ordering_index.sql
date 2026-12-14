-- Stable index for descending keyset pagination across large published catalogues.
CREATE INDEX IF NOT EXISTS products_published_created_id_idx
  ON public.products (created_at DESC, id DESC)
  WHERE is_published = true;
