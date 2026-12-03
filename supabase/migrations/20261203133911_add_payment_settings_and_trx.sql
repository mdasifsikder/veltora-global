/*
# Payment settings table + transaction IDs on orders

1. New Tables
- payment_settings: single-row-per-key store the admin edits from the dashboard
  (payoneer_email, payoneer_link, bkash_number, nagad_number, bank_account, usdt_wallet)
2. Modified Tables
- orders: add trx_id (customer's bKash/Nagad/Bank transaction reference) and payment_currency
3. Security
- RLS enabled on payment_settings; public read so checkout can show the merchant numbers;
  anon + authenticated grants (no-sign-in app), per-verb policies
4. Notes
- Keys are seeded with empty values; admin dashboard updates them by upsert
*/

CREATE TABLE IF NOT EXISTS payment_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS trx_id text DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_currency text DEFAULT 'USD';

ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON payment_settings TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_payment_settings" ON payment_settings;
CREATE POLICY "public_select_payment_settings" ON payment_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_payment_settings" ON payment_settings;
CREATE POLICY "public_insert_payment_settings" ON payment_settings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_payment_settings" ON payment_settings;
CREATE POLICY "public_update_payment_settings" ON payment_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

INSERT INTO payment_settings (key, value) VALUES
  ('payoneer_email', ''),
  ('payoneer_link', ''),
  ('bkash_number', ''),
  ('nagad_number', ''),
  ('bank_account', ''),
  ('usdt_wallet', '')
ON CONFLICT (key) DO NOTHING;
