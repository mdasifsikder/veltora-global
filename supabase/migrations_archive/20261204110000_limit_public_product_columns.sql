-- Public visitors can read only display-safe product fields.
-- Supplier costs, selling prices and operational fields remain server-only.
REVOKE ALL ON TABLE public.products FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, title, description, category, image_url, affiliate_url, partner_name, is_published, created_at)
  ON TABLE public.products TO anon, authenticated;

DROP POLICY IF EXISTS "public_read_active_catalog" ON public.products;
CREATE POLICY "public_read_active_catalog"
  ON public.products FOR SELECT TO anon, authenticated
  USING (is_published = true AND affiliate_url ~* '^https://');
