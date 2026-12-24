-- Normalize legacy CJ category paths that stored parent and child labels
-- separated by repeated whitespace instead of the storefront hierarchy delimiter.
UPDATE public.products
SET category = regexp_replace(btrim(category), '[[:space:]]{2,}', ' > ', 'g')
WHERE category ~ '[[:space:]]{2,}'
  AND category NOT LIKE '% > %';
