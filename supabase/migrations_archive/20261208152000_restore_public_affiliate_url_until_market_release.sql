-- Temporary compatibility for the currently deployed storefront.
-- The older production frontend still reads products.affiliate_url directly.
-- Revoke this grant again in a follow-up migration after the country-aware
-- storefront and market-specific search routes are deployed to production.
GRANT SELECT (affiliate_url) ON TABLE public.products TO anon, authenticated;
