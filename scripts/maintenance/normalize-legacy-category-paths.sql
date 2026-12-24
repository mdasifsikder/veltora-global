-- One-time repair for legacy CJ product category strings.
-- Already executed against the connected production database on 2026-12-25.
-- Safe to rerun: rows with canonical " > " hierarchy separators are untouched.
UPDATE public.products
SET category = regexp_replace(btrim(category), '[[:space:]]{2,}', ' > ', 'g')
WHERE category ~ '[[:space:]]{2,}'
  AND category NOT LIKE '% > %';
