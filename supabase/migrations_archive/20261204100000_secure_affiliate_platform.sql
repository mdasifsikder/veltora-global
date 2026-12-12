-- Veltora Global: secure affiliate-only platform foundation.
-- Compatible with the existing live schema (products.id is UUID).
-- Keep historical order/lead records, but remove all public Data API access.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS affiliate_url text,
  ADD COLUMN IF NOT EXISTS partner_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS merchant_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS affiliate_network text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS commission_rate numeric(7,3),
  ADD COLUMN IF NOT EXISTS commission_type text NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS link_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS disclosure text NOT NULL DEFAULT 'As an affiliate, Veltora Global may earn a commission from qualifying purchases.';

-- Preserve existing product records but do not publish them by default.
-- Existing affiliate_link values are not assumed valid or tracked.

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Products" ON public.products;
DROP POLICY IF EXISTS "Bot Insert Products" ON public.products;
DROP POLICY IF EXISTS "public_select_products" ON public.products;
DROP POLICY IF EXISTS "public_insert_products" ON public.products;
DROP POLICY IF EXISTS "public_update_products" ON public.products;
DROP POLICY IF EXISTS "public_delete_products" ON public.products;
DROP POLICY IF EXISTS "public_read_active_catalog" ON public.products;

DROP POLICY IF EXISTS "Public Insert Orders" ON public.orders;
DROP POLICY IF EXISTS "Public Read Own Order" ON public.orders;
DROP POLICY IF EXISTS "public_insert_orders" ON public.orders;
DROP POLICY IF EXISTS "public_select_orders" ON public.orders;
DROP POLICY IF EXISTS "public_update_orders" ON public.orders;
DROP POLICY IF EXISTS "public_delete_orders" ON public.orders;

DROP POLICY IF EXISTS "Public Insert Leads" ON public.customers_leads;
DROP POLICY IF EXISTS "public_upsert_leads" ON public.customers_leads;
DROP POLICY IF EXISTS "public_select_leads" ON public.customers_leads;
DROP POLICY IF EXISTS "public_update_leads" ON public.customers_leads;
DROP POLICY IF EXISTS "public_delete_leads" ON public.customers_leads;

DROP POLICY IF EXISTS "Bot Insert Logs" ON public.agent_logs;
DROP POLICY IF EXISTS "public_select_agent_logs" ON public.agent_logs;
DROP POLICY IF EXISTS "public_insert_agent_logs" ON public.agent_logs;

REVOKE ALL ON TABLE public.products, public.orders, public.customers_leads, public.agent_logs
  FROM PUBLIC, anon, authenticated;

CREATE POLICY "public_read_active_catalog"
  ON public.products FOR SELECT TO anon, authenticated
  USING (is_published = true AND affiliate_url ~* '^https://');

CREATE TABLE IF NOT EXISTS public.affiliate_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  base_url text NOT NULL,
  tracking_id text NOT NULL DEFAULT '',
  tracking_param text NOT NULL DEFAULT '',
  category_specialty text NOT NULL DEFAULT 'All',
  commission_pct numeric(7,3) NOT NULL DEFAULT 0 CHECK (commission_pct >= 0 AND commission_pct <= 100),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.affiliate_clicks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_title text NOT NULL DEFAULT '',
  partner_name text NOT NULL DEFAULT '',
  destination_host text NOT NULL DEFAULT '',
  clicked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_tasks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  command text NOT NULL,
  agent_name text NOT NULL DEFAULT 'ceo',
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','completed','failed','needs_approval')),
  result text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type text NOT NULL,
  message text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.affiliate_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.affiliate_partners, public.affiliate_clicks, public.ai_tasks, public.platform_events
  FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.products, public.orders, public.customers_leads, public.agent_logs,
  public.affiliate_partners, public.affiliate_clicks, public.ai_tasks, public.platform_events
  TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
