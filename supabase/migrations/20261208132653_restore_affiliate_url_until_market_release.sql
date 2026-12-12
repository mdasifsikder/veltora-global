-- Temporary compatibility for the currently deployed storefront.
-- Revoke this grant again after the country-aware frontend release is live.
GRANT SELECT (affiliate_url) ON TABLE public.products TO anon, authenticated;
