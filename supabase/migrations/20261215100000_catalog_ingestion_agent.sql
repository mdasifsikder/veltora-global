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
