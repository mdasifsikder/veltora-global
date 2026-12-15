-- Add an operational product quality agent. It audits the provider-issued
-- tracking link and per-country availability/stock evidence created by adapters.
-- It is read-only: it never publishes products or fabricates market evidence.
INSERT INTO public.agent_settings
  (id, display_name, enabled, integration_status, description, capabilities, updated_at)
VALUES
  ('product-quality-agent', 'Product Link & Country Availability Verification Agent', true, 'ready',
   'Audits provider-issued affiliate tracking-link evidence, merchant destination separation, per-country availability evidence freshness and stock freshness. Read-only; blocks publication recommendations when evidence is missing or stale.',
   '["provider_tracking_link_audit","country_availability_audit","stock_freshness_audit","publication_readiness_report"]'::jsonb,
   now())
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  enabled = true,
  integration_status = 'ready',
  description = EXCLUDED.description,
  capabilities = EXCLUDED.capabilities,
  updated_at = now();
