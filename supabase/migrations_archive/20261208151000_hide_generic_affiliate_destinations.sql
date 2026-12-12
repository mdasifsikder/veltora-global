-- Do not expose a generic affiliate destination to every visitor.
-- Country-specific affiliate destinations are served from product_market_availability
-- only after the matching market record has passed RLS verification.
REVOKE SELECT (affiliate_url) ON TABLE public.products FROM anon, authenticated;
