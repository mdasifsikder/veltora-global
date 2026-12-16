-- Central catalog ingestion agent for all registered affiliate networks.
-- Unsupported adapters remain visible but cannot fetch/import products.
INSERT INTO public.agent_settings
  (id, display_name, enabled, integration_status, description, capabilities, updated_at)
VALUES
  ('catalog-ingestion-agent', 'AI Catalog & Network Ingestion Agent', true, 'ready',
   'Coordinates approved affiliate-network product ingestion through provider-specific adapters, validates normalized records, tracks failures and never publishes unverified products.',
   '["network_registry","product_ingestion","pagination","stock_sync","country_availability","retry_reporting"]'::jsonb,
   now())
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  description = EXCLUDED.description,
  capabilities = EXCLUDED.capabilities,
  updated_at = now();

-- Durable per-account pagination checkpoints. No credentials or raw provider payloads are stored here.
CREATE TABLE IF NOT EXISTS public.affiliate_network_sync_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  network_account_id uuid NOT NULL REFERENCES public.affiliate_network_accounts(id) ON DELETE CASCADE,
  job_key text NOT NULL,
  cursor_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'idle'
    CHECK (status IN ('idle','running','completed','retrying','blocked')),
  pages_completed bigint NOT NULL DEFAULT 0 CHECK (pages_completed >= 0),
  records_seen bigint NOT NULL DEFAULT 0 CHECK (records_seen >= 0),
  records_imported bigint NOT NULL DEFAULT 0 CHECK (records_imported >= 0),
  records_skipped bigint NOT NULL DEFAULT 0 CHECK (records_skipped >= 0),
  last_error_code text NOT NULL DEFAULT '',
  last_started_at timestamptz,
  last_completed_at timestamptz,
  next_run_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (network_account_id, job_key)
);
CREATE INDEX IF NOT EXISTS affiliate_network_sync_state_due_idx
  ON public.affiliate_network_sync_state(status, next_run_at, updated_at);
ALTER TABLE public.affiliate_network_sync_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.affiliate_network_sync_state FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.affiliate_network_sync_state TO service_role;

