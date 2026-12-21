-- Keep the production Security Auditor activation reproducible across environments.
-- Scope is deliberately limited to the implemented, allowlisted passive baseline.
UPDATE public.agent_settings
SET enabled = true,
    integration_status = 'ready',
    description = 'Enabled for daily read-only passive security checks against the fixed Veltora production origin and four allowlisted public routes only. Findings are sanitized and queued for private owner review; no penetration testing, authenticated access, blocking, code changes, deployment, or secret rotation is authorized.',
    capabilities = '["allowlisted_passive_public_route_checks","http_security_header_baseline","daily_read_only_security_report","sanitized_private_owner_review_handoff"]'::jsonb,
    updated_at = now()
WHERE id = 'security-auditor';
