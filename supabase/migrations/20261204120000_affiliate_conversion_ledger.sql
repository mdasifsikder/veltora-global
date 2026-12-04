-- Verified affiliate conversion ledger. Only network-reported conversions are entered here.
CREATE TABLE IF NOT EXISTS affiliate_conversions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  network_name text NOT NULL,
  external_conversion_id text NOT NULL UNIQUE,
  product_id bigint REFERENCES products(id) ON DELETE SET NULL,
  commission_amount numeric(12,2) NOT NULL CHECK (commission_amount >= 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  occurred_at timestamptz,
  approved_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE affiliate_conversions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON affiliate_conversions FROM anon, authenticated;
GRANT ALL ON affiliate_conversions TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
