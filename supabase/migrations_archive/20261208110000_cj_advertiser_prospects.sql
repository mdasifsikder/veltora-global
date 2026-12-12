CREATE TABLE IF NOT EXISTS public.cj_advertiser_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  network_key text NOT NULL DEFAULT 'cj',
  advertiser_id text NOT NULL,
  advertiser_name text NOT NULL DEFAULT '',
  program_url text NOT NULL DEFAULT '',
  account_status text NOT NULL DEFAULT '',
  relationship_status text NOT NULL DEFAULT 'notjoined',
  category jsonb NOT NULL DEFAULT '[]'::jsonb,
  seven_day_epc numeric,
  three_month_epc numeric,
  priority_score integer NOT NULL DEFAULT 0,
  priority_reason text NOT NULL DEFAULT '',
  application_status text NOT NULL DEFAULT 'discovered',
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cj_advertiser_prospects_network_advertiser_key UNIQUE (network_key, advertiser_id)
);

CREATE INDEX IF NOT EXISTS cj_advertiser_prospects_priority_idx
  ON public.cj_advertiser_prospects (priority_score DESC, last_seen_at DESC);

ALTER TABLE public.cj_advertiser_prospects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cj_advertiser_prospects FROM anon, authenticated;
GRANT ALL ON TABLE public.cj_advertiser_prospects TO service_role;
