-- Add an always-on, no-spend marketing planner.
-- It drafts campaign material from real published catalog data; it never posts or buys ads.
INSERT INTO public.agent_settings
  (id, display_name, enabled, integration_status, description, capabilities)
VALUES
  ('marketing-agent','Marketing Growth Agent',true,'ready',
   'Runs a daily organic growth review, prepares SEO and social campaign drafts from published affiliate products, and reports catalog/traffic blockers. External publishing and paid campaigns remain owner-approved.',
   '["daily_growth_review","seo_drafts","social_content_drafts","campaign_planning","click_analytics"]'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  display_name=EXCLUDED.display_name,
  enabled=true,
  integration_status='ready',
  description=EXCLUDED.description,
  capabilities=EXCLUDED.capabilities,
  updated_at=now();
