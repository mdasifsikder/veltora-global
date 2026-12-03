/*
# Affiliate partners table + partner fields on products

1. New Tables
- affiliate_partners: unlimited partner networks the admin adds from the dashboard
  (name, base_url, tracking_id, tracking_param, category_specialty, commission_pct, active flag)
2. Modified Tables
- products: add partner_name so every product records which network it belongs to
3. Security
- RLS enabled on affiliate_partners; public read (storefront/agents need to read partners),
  anon + authenticated writes (no-sign-in app), per-verb policies
4. Notes
- Seeded empty; the admin adds partners via the "+ Add New Partner" button
*/

CREATE TABLE IF NOT EXISTS affiliate_partners (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  base_url text NOT NULL DEFAULT '',
  tracking_id text DEFAULT '',
  tracking_param text DEFAULT 'tag',
  category_specialty text DEFAULT 'All',
  commission_pct numeric(5,2) DEFAULT 5.00,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS partner_name text DEFAULT '';

ALTER TABLE affiliate_partners ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON affiliate_partners TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_partners" ON affiliate_partners;
CREATE POLICY "public_select_partners" ON affiliate_partners FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_partners" ON affiliate_partners;
CREATE POLICY "public_insert_partners" ON affiliate_partners FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_partners" ON affiliate_partners;
CREATE POLICY "public_update_partners" ON affiliate_partners FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_partners" ON affiliate_partners;
CREATE POLICY "public_delete_partners" ON affiliate_partners FOR DELETE TO anon, authenticated USING (true);
