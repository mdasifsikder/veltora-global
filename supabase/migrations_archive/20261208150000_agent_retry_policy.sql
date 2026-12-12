-- Bounded retry and worker-lease metadata for durable agent tasks.
ALTER TABLE public.ai_tasks
  ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS locked_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_error text NOT NULL DEFAULT '';
ALTER TABLE public.ai_tasks
  ADD CONSTRAINT ai_tasks_attempt_count_check CHECK (attempt_count >= 0),
  ADD CONSTRAINT ai_tasks_max_attempts_check CHECK (max_attempts BETWEEN 1 AND 5);
CREATE INDEX IF NOT EXISTS ai_tasks_due_queue_idx
  ON public.ai_tasks(status, next_retry_at, created_at);
CREATE INDEX IF NOT EXISTS ai_tasks_worker_lease_idx
  ON public.ai_tasks(status, locked_at);
