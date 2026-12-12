-- Enable bounded, database-backed agent workflows only.
-- These agents can read catalog records and produce reports/drafts; they cannot publish,
-- contact third parties, create accounts, spend money, or mutate products.
INSERT INTO public.agent_settings
  (id, display_name, enabled, integration_status, description, capabilities)
VALUES
  ('product-research','Product Research Agent',true,'ready',
   'Reviews existing Veltora catalog and approved network records; produces product opportunity and data-quality reports. No live supplier claims or product publishing.',
   '["catalog_research","network_status_review","product_quality_report"]'::jsonb),
  ('seo-agent','SEO Agent',true,'ready',
   'Audits published product metadata and generates SEO recommendations from stored catalog data. No external crawl or search-ranking claims.',
   '["catalog_seo_audit","seo_recommendations"]'::jsonb),
  ('content-agent','Content Agent',true,'ready',
   'Creates reviewable marketing and product-content drafts from published products with HTTPS affiliate links. Never publishes automatically.',
   '["product_content_drafts","social_copy_drafts","content_review"]'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  display_name=EXCLUDED.display_name,
  enabled=true,
  integration_status='ready',
  description=EXCLUDED.description,
  capabilities=EXCLUDED.capabilities,
  updated_at=now();
