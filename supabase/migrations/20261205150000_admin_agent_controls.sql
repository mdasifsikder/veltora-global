-- Admin-controlled registry for every Veltora agent.
-- Only the server-side service role can read or modify agent controls.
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
ALTER TABLE public.agent_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.agent_settings TO service_role;

INSERT INTO public.agent_settings (id,display_name,enabled,integration_status,description,capabilities) VALUES
('ceo-orchestrator','CEO Orchestrator',true,'ready','Routes owner commands to supported workflows and tracks execution.','["task_routing","task_tracking"]'::jsonb),
('affiliate-auditor','Affiliate Link Auditor',true,'ready','Read-only audit of affiliate destinations and product records.','["affiliate_audit"]'::jsonb),
('catalog-manager','Catalog Manager',true,'ready','Read-only product catalog reporting.','["catalog_report"]'::jsonb),
('analytics-agent','Analytics Agent',true,'ready','Read-only outbound click analytics.','["click_analytics"]'::jsonb),
('security-auditor','Security Auditor',false,'approval_required','Security review is gated; no automatic policy changes.','["security_review"]'::jsonb),
('market-research','Market Research Agent',false,'not_connected','Requires an approved live research source.','[]'::jsonb),
('product-research','Product Research Agent',false,'not_connected','Requires merchant or supplier data sources.','[]'::jsonb),
('supplier-verification','Supplier Verification Agent',false,'approval_required','Requires supplier evidence and owner approval.','[]'::jsonb),
('seo-agent','SEO Agent',false,'not_connected','Requires search data source integration.','[]'::jsonb),
('content-agent','Content Agent',false,'not_connected','Requires an approved content-generation provider.','[]'::jsonb),
('social-agent','Social Media Agent',false,'not_connected','Requires connected social accounts and posting permission.','[]'::jsonb),
('traffic-growth','Traffic Growth Agent',false,'approval_required','Traffic campaigns require explicit owner approval; paid spend remains disabled.','[]'::jsonb),
('developer-agent','Developer Agent',false,'approval_required','Repository changes and deployments require explicit approval.','[]'::jsonb)
ON CONFLICT (id) DO NOTHING;
