-- Veltora Global: secure affiliate-only platform foundation.
-- Existing customer checkout/order tables are retained for historical data, but public access is revoked.
REVOKE ALL ON TABLE products FROM anon, authenticated;
GRANT SELECT ON TABLE products TO anon, authenticated;
DROP POLICY IF EXISTS "public_select_products" ON products;
DROP POLICY IF EXISTS "public_insert_products" ON products;
DROP POLICY IF EXISTS "public_update_products" ON products;
DROP POLICY IF EXISTS "public_delete_products" ON products;
CREATE POLICY "public_read_active_catalog" ON products FOR SELECT TO anon, authenticated USING (COALESCE(is_published, true) = true);

REVOKE ALL ON TABLE orders FROM anon, authenticated;
REVOKE ALL ON TABLE customers_leads FROM anon, authenticated;
REVOKE ALL ON TABLE agent_logs FROM anon, authenticated;
REVOKE ALL ON TABLE payment_settings FROM anon, authenticated;
REVOKE ALL ON TABLE affiliate_partners FROM anon, authenticated;

DROP POLICY IF EXISTS "public_insert_orders" ON orders;
DROP POLICY IF EXISTS "public_select_orders" ON orders;
DROP POLICY IF EXISTS "public_update_orders" ON orders;
DROP POLICY IF EXISTS "public_delete_orders" ON orders;
DROP POLICY IF EXISTS "public_upsert_leads" ON customers_leads;
DROP POLICY IF EXISTS "public_select_leads" ON customers_leads;
DROP POLICY IF EXISTS "public_update_leads" ON customers_leads;
DROP POLICY IF EXISTS "public_delete_leads" ON customers_leads;
DROP POLICY IF EXISTS "public_select_agent_logs" ON agent_logs;
DROP POLICY IF EXISTS "public_insert_agent_logs" ON agent_logs;
DROP POLICY IF EXISTS "public_select_payment_settings" ON payment_settings;
DROP POLICY IF EXISTS "public_insert_payment_settings" ON payment_settings;
DROP POLICY IF EXISTS "public_update_payment_settings" ON payment_settings;
DROP POLICY IF EXISTS "public_select_affiliate_partners" ON affiliate_partners;
DROP POLICY IF EXISTS "public_insert_affiliate_partners" ON affiliate_partners;
DROP POLICY IF EXISTS "public_update_affiliate_partners" ON affiliate_partners;
DROP POLICY IF EXISTS "public_delete_affiliate_partners" ON affiliate_partners;

ALTER TABLE products ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS merchant_url text NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS affiliate_network text NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS commission_rate numeric(7,3);
ALTER TABLE products ADD COLUMN IF NOT EXISTS commission_type text NOT NULL DEFAULT 'unknown';
ALTER TABLE products ADD COLUMN IF NOT EXISTS link_verified_at timestamptz;
ALTER TABLE products ADD COLUMN IF NOT EXISTS disclosure text NOT NULL DEFAULT 'As an affiliate, Veltora Global may earn a commission from qualifying purchases.';

CREATE TABLE IF NOT EXISTS affiliate_clicks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id bigint REFERENCES products(id) ON DELETE SET NULL,
  product_title text NOT NULL DEFAULT '',
  partner_name text NOT NULL DEFAULT '',
  destination_host text NOT NULL DEFAULT '',
  clicked_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE affiliate_clicks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON affiliate_clicks FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS ai_tasks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  command text NOT NULL,
  agent_name text NOT NULL DEFAULT 'ceo',
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','needs_approval')),
  result text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ai_tasks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ai_tasks FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS platform_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type text NOT NULL,
  message text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE platform_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform_events FROM anon, authenticated;

GRANT ALL ON TABLE products, orders, customers_leads, agent_logs, payment_settings, affiliate_partners, affiliate_clicks, ai_tasks, platform_events TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
