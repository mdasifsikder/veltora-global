-- Correct the Admin capability descriptions to match the actual worker implementation.
-- This changes labels/metadata only; it does not enable or disable any agent.
UPDATE public.agent_settings SET
  description = 'Read-only audit of affiliate destinations, exact-link verification timestamps, approved network and advertiser programme status, current country evidence, and affiliate disclosure. Does not click tracking links or modify products.',
  capabilities = '["affiliate_audit","tracking_link_verification_timestamp_audit","advertiser_program_approval_audit","country_evidence_audit","disclosure_audit"]'::jsonb
WHERE id = 'affiliate-auditor';

UPDATE public.agent_settings SET
  description = 'Reports rolling seven-day affiliate outbound clicks and CJ commission records. When a Google service account plus GA4_PROPERTY_ID and GOOGLE_SEARCH_CONSOLE_SITE_URL are configured with read-only access, it also reports GA4 sessions/channels/landing pages and Search Console queries/pages/countries. It never treats affiliate clicks as visitors or sales.',
  capabilities = '["affiliate_click_analytics","cj_commission_sync","commission_status_reporting"]'::jsonb
WHERE id = 'analytics-agent';

UPDATE public.agent_settings SET
  description = 'Runs the connected CJ product-feed workflow for joined and approved advertiser programmes, resumes bounded feed pagination, deduplicates provider products, refreshes evidence and creates drafts. Product Quality controls publication separately.',
  capabilities = '["cj_approved_feed_sync","joined_advertiser_filtering","bounded_catalog_pagination","duplicate_safe_import","country_market_evidence_refresh"]'::jsonb
WHERE id = 'catalog-ingestion-agent';

UPDATE public.agent_settings SET
  description = 'Read-only catalog integrity reporting: published/draft counts, missing titles, short descriptions, missing categories/images/tracking URLs and duplicate-title candidates.',
  capabilities = '["catalog_integrity_report","duplicate_title_detection","product_metadata_quality_report"]'::jsonb
WHERE id = 'catalog-manager';

UPDATE public.agent_settings SET
  description = 'Produces a read-only business snapshot, reports blockers and queues bounded specialist handoffs for product, affiliate, marketing, SEO and analytics work. It cannot independently change code, deploy, spend money or submit external applications.',
  capabilities = '["operations_snapshot","bounded_specialist_delegation","task_tracking","blocker_reporting"]'::jsonb
WHERE id = 'ceo-orchestrator';

UPDATE public.agent_settings SET
  description = 'Creates ethical buyer-journey hypotheses and platform-specific creative drafts from verified product facts and recorded clicks. Draft-only; no sensitive profiling, external posting, direct messaging or paid spend.',
  capabilities = '["ethical_buyer_journey_analysis","platform_specific_content_drafts","audience_hypothesis_testing","conversion_funnel_recommendations"]'::jsonb
WHERE id = 'consumer-psychology-agent';

UPDATE public.agent_settings SET
  description = 'Creates factual product-content and social-copy drafts from published products with HTTPS affiliate destinations. Results are stored in the task center for owner review; no automatic publishing.',
  capabilities = '["product_content_drafts","social_copy_drafts","content_review"]'::jsonb
WHERE id = 'content-agent';

UPDATE public.agent_settings SET
  description = 'Paused by design: this worker has no autonomous GitHub write/deploy capability. Code changes require a scoped owner-approved implementation workflow and successful CI.',
  capabilities = '[]'::jsonb
WHERE id = 'developer-agent';

UPDATE public.agent_settings SET
  description = 'Researches the connected CJ network only: checks official CJ publisher information, reviews saved CJ advertiser prospects and creates deduplicated owner-review application proposals. Never submits applications or contacts advertisers.',
  capabilities = '["cj_official_page_check","cj_advertiser_prospect_research","owner_approval_proposals"]'::jsonb
WHERE id = 'market-research';

UPDATE public.agent_settings SET
  description = 'Runs a daily organic-growth review using published affiliate product facts and measured affiliate clicks. Uses configured free AI providers when credentials exist; otherwise produces a deterministic template. Creates search-intent ideas, page/content plans and platform drafts, but does not publish, message or spend.',
  capabilities = '["daily_organic_growth_review","search_intent_ideas","seo_content_drafts","social_content_drafts","campaign_planning","affiliate_click_analysis"]'::jsonb
WHERE id = 'marketing-agent';

UPDATE public.agent_settings SET
  description = 'Enforces the strict publication gate using approved network and advertiser relationships, exact HTTPS tracking-link verification, complete product facts, disclosure and current country-specific merchant evidence. Publishes only eligible drafts and unpublishes records that fail the gate.',
  capabilities = '["provider_tracking_link_audit","country_availability_audit","stock_freshness_audit","automatic_publication_of_eligible_products"]'::jsonb
WHERE id = 'product-quality-agent';

UPDATE public.agent_settings SET
  description = 'Reviews the catalog and connected CJ advertiser relationships, discovers source-confirmed CJ advertiser prospects and reports product/market opportunities. It does not import non-joined products; Catalog Ingestion handles approved joined feeds.',
  capabilities = '["cj_advertiser_prospect_discovery","catalog_opportunity_review","network_status_review","product_quality_gap_report"]'::jsonb
WHERE id = 'product-research';

UPDATE public.agent_settings SET
  description = 'Paused by design: verified read-only RLS and database-policy inspection is not implemented in the worker. No security policies are changed automatically.',
  capabilities = '["security_review"]'::jsonb
WHERE id = 'security-auditor';

UPDATE public.agent_settings SET
  description = 'Performs live technical checks of homepage metadata, canonical tags, structured data, GTM, robots, sitemap and admin noindex, then returns prioritized product-level on-page SEO recommendations. It does not change pages or claim Search Console rankings.',
  capabilities = '["technical_seo_audit","catalog_on_page_recommendations","sitemap_robots_metadata_check"]'::jsonb
WHERE id = 'seo-agent';

UPDATE public.agent_settings SET
  description = 'Not connected: requires official platform OAuth authorization and owner-approved scopes. No social account creation, posting or direct messaging occurs before connection and permission.',
  capabilities = '[]'::jsonb
WHERE id = 'social-agent';

UPDATE public.agent_settings SET
  description = 'Not applicable to Veltora affiliate-only operations: partner merchants handle stock, checkout and fulfilment. No supplier onboarding or supplier payments are part of this model.',
  capabilities = '[]'::jsonb
WHERE id = 'supplier-verification';

UPDATE public.agent_settings SET
  description = 'Parked to avoid duplicate work: the enabled Marketing Growth Agent owns organic traffic planning. No separate paid-traffic or spend workflow is enabled.',
  capabilities = '[]'::jsonb
WHERE id = 'traffic-growth';
