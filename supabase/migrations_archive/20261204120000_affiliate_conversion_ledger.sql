-- Network-reported affiliate conversions. Only the server-side service role can access this table.
CREATE TABLE IF NOT EXISTS public.affiliate_conversions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  network_name text NOT NULL,
  external_conversion_id text NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  commission_amount numeric(12,2) NOT NULL CHECK (commission_amount >= 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  occurred_at timestamptz,
  approved_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (network_name, external_conversion_id)
);
ALTER TABLE public.affiliate_conversions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.affiliate_conversions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.affiliate_conversions TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
