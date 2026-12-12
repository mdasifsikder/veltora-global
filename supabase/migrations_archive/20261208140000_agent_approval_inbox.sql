-- Durable owner approval inbox for actions agents cannot safely perform autonomously.
CREATE TABLE IF NOT EXISTS public.agent_approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id bigint REFERENCES public.ai_tasks(id) ON DELETE SET NULL,
  agent_name text NOT NULL DEFAULT 'ceo-orchestrator',
  action_type text NOT NULL DEFAULT 'external_action',
  title text NOT NULL,
  explanation text NOT NULL,
  risk_level text NOT NULL DEFAULT 'medium'
    CHECK (risk_level IN ('low','medium','high','critical')),
  requested_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','expired','cancelled')),
  owner_note text NOT NULL DEFAULT '',
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by text,
  CONSTRAINT agent_approval_requests_task_unique UNIQUE (task_id)
);
ALTER TABLE public.agent_approval_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_approval_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.agent_approval_requests TO service_role;
CREATE INDEX IF NOT EXISTS agent_approval_requests_status_requested_idx
  ON public.agent_approval_requests(status, requested_at DESC);
