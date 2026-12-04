-- Merchant-authorized embedded checkout configuration.
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS checkout_url text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS checkout_embed_enabled boolean NOT NULL DEFAULT false;
REVOKE ALL ON TABLE public.products FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, title, description, category, image_url, affiliate_url, partner_name, is_published, created_at, checkout_url, checkout_embed_enabled) ON TABLE public.products TO anon, authenticated;
DROP POLICY IF EXISTS "public_read_active_catalog" ON public.products;
CREATE POLICY "public_read_active_catalog" ON public.products FOR SELECT TO anon, authenticated USING (is_published = true AND affiliate_url ~* '^https://');
