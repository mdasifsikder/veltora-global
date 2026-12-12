ALTER TABLE public.affiliate_conversions
  ADD COLUMN IF NOT EXISTS payout_status text NOT NULL DEFAULT 'unknown';

ALTER TABLE public.affiliate_conversions
  DROP CONSTRAINT IF EXISTS affiliate_conversions_payout_status_check;

ALTER TABLE public.affiliate_conversions
  ADD CONSTRAINT affiliate_conversions_payout_status_check
  CHECK (payout_status IN ('unknown','not_ready','approved_not_locked','in_payout_cycle','prepared_for_payment','not_eligible'));
