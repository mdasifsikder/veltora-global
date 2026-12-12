/*
# Create store tables: products, orders, customers_leads, agent_logs

1. New Tables
- products: catalog items with supplier cost, selling price (45% commission), real photo URL
- orders: customer orders with profit breakdown and tracking code
- customers_leads: customer emails with lifetime spend (unique email for upsert)
- agent_logs: record of autonomous AI agent runs
2. Security
- RLS enabled on all four tables
- anon + authenticated grants because the storefront is a public, no-sign-in app
- Separate CRUD policies per verb, intentionally public (shared storefront data)
3. Seed
- 10 starter products (2 per category) with real Pexels photo URLs
*/

CREATE TABLE IF NOT EXISTS products (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  description text DEFAULT '',
  category text NOT NULL DEFAULT 'Tech Gadgets',
  supplier_price numeric(10,2) NOT NULL DEFAULT 0,
  selling_price numeric(10,2) NOT NULL DEFAULT 0,
  image_url text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  shipping_address text DEFAULT '',
  product_title text DEFAULT '',
  payment_method text DEFAULT '',
  total_paid numeric(10,2) NOT NULL DEFAULT 0,
  supplier_cost numeric(10,2) NOT NULL DEFAULT 0,
  net_profit numeric(10,2) NOT NULL DEFAULT 0,
  status text DEFAULT 'Order Confirmed',
  tracking_code text UNIQUE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers_leads (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text UNIQUE NOT NULL,
  name text DEFAULT '',
  country text DEFAULT '',
  total_spent numeric(10,2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  agent_name text DEFAULT 'product-agent',
  products_added int DEFAULT 0,
  note text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON products TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON customers_leads TO anon, authenticated;
GRANT SELECT ON agent_logs TO anon, authenticated;
GRANT INSERT ON agent_logs TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_products" ON products;
CREATE POLICY "public_select_products" ON products FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_products" ON products;
CREATE POLICY "public_insert_products" ON products FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_products" ON products;
CREATE POLICY "public_update_products" ON products FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_products" ON products;
CREATE POLICY "public_delete_products" ON products FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_orders" ON orders;
CREATE POLICY "public_insert_orders" ON orders FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_select_orders" ON orders;
CREATE POLICY "public_select_orders" ON orders FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_update_orders" ON orders;
CREATE POLICY "public_update_orders" ON orders FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_orders" ON orders;
CREATE POLICY "public_delete_orders" ON orders FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_upsert_leads" ON customers_leads;
CREATE POLICY "public_upsert_leads" ON customers_leads FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_select_leads" ON customers_leads;
CREATE POLICY "public_select_leads" ON customers_leads FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_update_leads" ON customers_leads;
CREATE POLICY "public_update_leads" ON customers_leads FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_leads" ON customers_leads;
CREATE POLICY "public_delete_leads" ON customers_leads FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_select_agent_logs" ON agent_logs;
CREATE POLICY "public_select_agent_logs" ON agent_logs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_agent_logs" ON agent_logs;
CREATE POLICY "public_insert_agent_logs" ON agent_logs FOR INSERT TO anon, authenticated WITH CHECK (true);

INSERT INTO products (title, description, category, supplier_price, selling_price, image_url) VALUES
('Slim-Fit Stretch Denim Jeans', 'Premium stretch denim with worldwide tracked shipping.', 'Fashion & Shirts', 24.00, 34.80, 'https://images.pexels.com/photos/16390576/pexels-photo-16390576.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Classic Cotton Casual Shirt', 'Breathable year-round shirt from verified suppliers.', 'Fashion & Shirts', 19.00, 27.55, 'https://images.pexels.com/photos/6764116/pexels-photo-6764116.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Pro Wireless Earbuds ANC', 'Noise-cancelling earbuds with 30h charging case.', 'Tech Gadgets', 22.00, 31.90, 'https://images.pexels.com/photos/3921817/pexels-photo-3921817.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Minimal Bluetooth Earbuds', 'Sleek pocket-size audio with crystal-clear calls.', 'Tech Gadgets', 18.00, 26.10, 'https://images.pexels.com/photos/33797659/pexels-photo-33797659.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Executive Steel Luxury Watch', 'Stainless-steel bracelet watch, water resistant.', 'Watches & Luxury', 42.00, 60.90, 'https://images.pexels.com/photos/190819/pexels-photo-190819.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Gold-Trim Chronograph Watch', 'Elegant chronograph with genuine leather strap.', 'Watches & Luxury', 38.00, 55.10, 'https://images.pexels.com/photos/3809175/pexels-photo-3809175.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Scandinavian Pendant Lamp Set', 'Designer pendant lights for modern interiors.', 'Home & Lifestyle', 31.00, 44.95, 'https://images.pexels.com/photos/8359466/pexels-photo-8359466.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Wooden Cabinet Corner Lamp', 'Warm ambient lamp handcrafted from solid wood.', 'Home & Lifestyle', 27.00, 39.15, 'https://images.pexels.com/photos/5824490/pexels-photo-5824490.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('AI Productivity Suite (1 Year)', 'License key for a full AI writing and analytics suite.', 'Software & AI', 15.00, 21.75, 'https://images.pexels.com/photos/34804011/pexels-photo-34804011.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'),
('Smart Workflow Automation Pro', 'Automate tasks with this AI-powered desktop assistant.', 'Software & AI', 21.00, 30.45, 'https://images.pexels.com/photos/3862599/pexels-photo-3862599.jpeg?auto=compress&cs=tinysrgb&h=650&w=940')
ON CONFLICT DO NOTHING;
