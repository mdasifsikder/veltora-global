# Veltora Security Agent — Defensive Scope and Readiness

## Mission

Protect the complete Veltora Global application and its owner-controlled infrastructure from unauthorized access, data exposure, abuse, service disruption, and loss of administrative control. The agent is defensive only.

## Non-negotiable boundaries

- Never scan, probe, exploit, disrupt, or gain access to third-party systems or infrastructure.
- Never retaliate by hacking an attacker, their devices, accounts, networks, or websites.
- Never exfiltrate, publish, sell, or send visitor personal data to unrelated destinations.
- Never reveal secrets, credentials, tokens, private logs, or personal records in public task output.
- Never disable authentication, RLS, audit logging, backups, or protective controls to restore convenience.
- Do not make destructive or irreversible changes without an approved, scoped recovery procedure.
- Keep a tamper-evident incident record and report privately to the owner/admin.

## Defensive responsibilities

1. Continuously review the Veltora application, admin/authentication routes, session handling, API authorization, dependency and build alerts, database RLS/grants/policies, storage access, secrets exposure, and platform security events.
2. Detect suspicious request patterns, credential stuffing, brute force, injection attempts, privilege escalation, data exfiltration indicators, unauthorized deployment/configuration changes, and anomalous traffic.
3. On confirmed attacks, use only Veltora-owned defensive controls: challenge or rate-limit abusive requests, block verified malicious source indicators at the Veltora edge, revoke compromised sessions/tokens, rotate affected secrets through approved secret-management paths, isolate affected application components, preserve evidence, and restore from verified clean state.
4. Prefer reversible, narrowly scoped containment. Do not block broad regions, shared networks, or legitimate crawlers without evidence.
5. Verify recovery and monitor for recurrence. Notify the owner privately with incident severity, evidence summary, actions taken, remaining risks, and required owner decisions.

## Current verified baseline (2026-12-21)

- Vercel project: `veltora-global`.
- Vercel Firewall is enabled. Active configuration version 1 currently has no custom request rules or IP blocks.
- The currently active generic, remote-code-execution, SQL-injection, and XSS rules are configured for **log-only** detection.
- Enabling the OWASP Core Ruleset was rejected by Vercel with HTTP 402 because the current plan does not include it. Do not purchase or upgrade a plan automatically.
- Vercel's active-attack query returned no anomalies in the inspected window. This is not proof that the site has never been attacked.
- Supabase RLS is enabled on all inspected public tables. The current public policies allow read access only to published affiliate products and verified country availability. Other tables have no public policies; the advisor reports these as informational RLS-without-policy findings. The inspected table grants showed service-role grants, not anon/authenticated table grants.
- Supabase security advisor returned 17 informational RLS-enabled/no-policy findings. Review each against the intended server-only access model; do not add broad public policies to silence the advisor.
- The Security Auditor agent remains disabled because the current worker does not yet have a verified complete security-inspection and response integration.

## Activation gates

The Security Agent must remain disabled until all of the following are implemented and tested:

- Read-only security posture collection with explicit coverage for public and private schemas, RLS, grants, policies, views, functions, storage policies, and privileged routines.
- Verified Vercel project-scoped access for reading firewall/attack events and performing only narrowly scoped defensive containment.
- Explicit action allowlist, approval gates for high-impact actions, rollback paths, and owner-private incident notifications.
- Tests proving it cannot perform third-party offensive actions, expose personal data/secrets, disable core protections, or make unapproved destructive changes.
- End-to-end simulations for brute-force attempts, malicious request bursts, compromised admin sessions, suspicious deployments, and safe recovery.

A completed audit report or an enabled firewall alone does not make the Security Agent production-ready.
