-- ARCHIVED LOCAL RECONSTRUCTION BASELINE.
-- This version was never applied in Production. It is outside supabase/migrations/
-- so the Supabase CLI will not mistake it for an unapplied Production migration.
-- Do not run against Production or an existing database.
-- Reproducible baseline for Veltora's existing UUID-based schema.
-- All objects are created idempotently so this migration can be safely applied
-- to the current live database, where these objects already exist.
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  category text DEFAULT 'Trending',
  supplier_price numeric NOT NULL,
  selling_price numeric NOT NULL,
  image_url text,
  supplier_url text,
  mode text NOT NULL DEFAULT 'affiliate',
  affiliate_link text,
  created_at timestamptz DEFAULT now(),
  affiliate_url text,
  partner_name text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT false,
  merchant_url text NOT NULL DEFAULT '',
  affiliate_network text NOT NULL DEFAULT '',
  commission_rate numeric(7,3),
  commission_type text NOT NULL DEFAULT 'unknown',
  link_verified_at timestamptz,
  disclosure text NOT NULL DEFAULT 'As an affiliate, Veltora Global may earn a commission from qualifying purchases.',
  checkout_url text NOT NULL DEFAULT '',
  checkout_embed_enabled boolean NOT NULL DEFAULT false,
  network_product_id text,
  network_advertiser_id text,
  network_catalog_id text,
  currency text NOT NULL DEFAULT 'USD',
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(category, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(partner_name, '')), 'C')
  ) STORED,
  CONSTRAINT products_affiliate_network_external_identity_key
    UNIQUE (affiliate_network, network_advertiser_id, network_product_id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  shipping_address text NOT NULL,
  total_paid numeric NOT NULL,
  supplier_cost numeric NOT NULL,
  net_profit numeric NOT NULL,
  status text DEFAULT 'Auto-Forwarded to Supplier',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customers_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  email text NOT NULL UNIQUE,
  country text,
  interested_category text,
  total_spent numeric DEFAULT 0,
  last_contacted_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name text NOT NULL,
  action_summary text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agent_settings (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  integration_status text NOT NULL DEFAULT 'not_connected'
    CHECK (integration_status IN ('ready','not_connected','approval_required')),
  description text NOT NULL DEFAULT '',
  capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.site_settings TO service_role;

ALTER TABLE public.agent_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.agent_settings TO service_role;

CREATE INDEX IF NOT EXISTS products_published_created_at_idx
  ON public.products (created_at DESC) WHERE is_published = true;
CREATE INDEX IF NOT EXISTS products_search_vector_published_idx
  ON public.products USING GIN (search_vector) WHERE is_published = true;

INSERT INTO public.agent_settings
  (id, display_name, enabled, integration_status, description, capabilities)
VALUES
  ('ceo-orchestrator','CEO Orchestrator',false,'ready','Routes owner commands to supported workflows and tracks execution.','["task_routing","task_tracking"]'::jsonb),
  ('affiliate-auditor','Affiliate Link Auditor',false,'ready','Read-only audit of affiliate destinations and product records.','["affiliate_audit"]'::jsonb),
  ('catalog-manager','Catalog Manager',false,'ready','Read-only product catalog reporting.','["catalog_report"]'::jsonb),
  ('analytics-agent','Analytics Agent',false,'ready','Read-only outbound click analytics.','["click_analytics"]'::jsonb),
  ('security-auditor','Security Auditor',false,'approval_required','Security review is gated; no automatic policy changes.','["security_review"]'::jsonb),
  ('market-research','Market Research Agent',false,'ready','Reviews local network status, catalog readiness and click data; prepares outreach drafts only.','["local_network_status_review","catalog_readiness_review","affiliate_click_summary","owner_review_outreach_draft"]'::jsonb),
  ('product-research','Product Research Agent',false,'ready','Reviews approved network and catalog data; creates unpublished drafts only.','["catalog_research","network_status_review","product_quality_report"]'::jsonb),
  ('seo-agent','SEO Agent',false,'ready','Audits published product metadata and generates SEO recommendations.','["catalog_seo_audit","seo_recommendations"]'::jsonb),
  ('content-agent','Content Agent',false,'ready','Creates reviewable marketing and product-content drafts; never publishes automatically.','["product_content_drafts","social_copy_drafts","content_review"]'::jsonb),
  ('marketing-agent','Marketing Growth Agent',false,'ready','Plans organic growth from verified product facts; external publishing and paid campaigns remain owner-approved.','["daily_growth_review","seo_drafts","social_content_drafts","campaign_planning","click_analytics"]'::jsonb),
  ('social-agent','Social Media Agent',false,'not_connected','Requires connected social accounts and owner approval.','[]'::jsonb),
  ('supplier-verification','Supplier Verification Agent',false,'approval_required','Requires supplier evidence and owner approval.','[]'::jsonb),
  ('traffic-growth','Traffic Growth Agent',false,'approval_required','Traffic campaigns require explicit owner approval; paid spend remains disabled.','[]'::jsonb),
  ('developer-agent','Developer Agent',false,'approval_required','Repository changes and deployments require explicit approval.','[]'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_settings (key,value)
VALUES
  ('adsense','{"enabled":false,"client_id":"","slot_id":""}'::jsonb),
  ('automation_control','{"emergency_stop":false,"auto_business_enabled":true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
