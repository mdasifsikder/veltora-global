ALTER TABLE public.affiliate_conversions
  DROP CONSTRAINT IF EXISTS affiliate_conversions_commission_amount_check;

-- CJ sends separate correction transactions. Their signed deltas must be
-- retained so the approved commission ledger can reconcile reversals.
ALTER TABLE public.affiliate_conversions
  ADD CONSTRAINT affiliate_conversions_commission_amount_check
  CHECK (commission_amount IS NOT NULL);
