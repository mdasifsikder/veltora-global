-- Public visitors need only catalog display fields. Never expose supplier cost,
-- internal margins, private notes, or operational metadata through the anon API.
ALTER TABLE products ADD COLUMN IF NOT EXISTS partner_name text NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true;

REVOKE ALL ON TABLE products FROM anon, authenticated;
GRANT SELECT (id, title, description, category, image_url, affiliate_url, partner_name, is_published, created_at)
  ON TABLE products TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_products" ON products;
DROP POLICY IF EXISTS "public_read_active_catalog" ON products;
CREATE POLICY "public_read_active_catalog"
  ON products FOR SELECT TO anon, authenticated USING (is_published = true);
