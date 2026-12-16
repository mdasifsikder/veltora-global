-- Adds a draft-only specialist for ethical buyer research and platform-specific creative.
-- It does not connect social accounts, publish posts, profile individuals, or spend money.
INSERT INTO public.agent_settings
  (id, display_name, enabled, integration_status, description, capabilities, updated_at)
VALUES
  (
    'consumer-psychology-agent',
    'Consumer Psychology & Platform Marketing Agent',
    true,
    'ready',
    'Ethical consumer-insight hypotheses and platform-specific content drafts for Facebook, Instagram, TikTok, YouTube Shorts, Pinterest and Google. Draft-only; no sensitive profiling, external posting, direct messaging or paid spend.',
    '["ethical_buyer_journey_analysis","platform_specific_content_drafts","audience_hypothesis_testing","conversion_funnel_recommendations"]'::jsonb,
    now()
  )
ON CONFLICT (id) DO NOTHING;
