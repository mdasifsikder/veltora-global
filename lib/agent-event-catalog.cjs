'use strict';

// One source of truth for agent event timing, operating contracts and handoffs.
// The worker stores the runbook in ai_tasks.command so Admin task history remains
// self-describing even when a specialist is activated manually.
const AGENT_EVENTS = Object.freeze([
  {
    id: 'market-research', intervalMinutes: 7 * 24 * 60, trigger: 'scheduled',
    title: 'Weekly Partner & Network Readiness Review',
    purpose: 'Review registered affiliate networks, publisher readiness and source-confirmed advertiser prospects.',
    inputs: 'Approved network account metadata, saved prospect records, official public programme pages.',
    outputs: 'Evidence-backed partner readiness report and owner-review proposals with official application URLs.',
    success: 'Every proposed prospect has an official source and a deduplicated owner decision; no application is submitted.',
    failure: 'Record the exact provider/source error; bounded worker retry applies, then leave the item for owner review.',
    safeguards: 'Research only. Never contact advertisers, submit applications, accept terms, infer approval or import non-joined products.',
    handoff: 'Owner reviews applications; after approval and credentials are configured, Catalog Ingestion may use the approved provider.'
  },
  {
    id: 'catalog-ingestion-agent', intervalMinutes: 4 * 60, trigger: 'scheduled',
    title: 'Recurring Affiliate Network Product Ingestion',
    purpose: 'Discover and import genuinely new products from connected, approved affiliate providers and joined active advertiser programmes.',
    inputs: 'Enabled network accounts, secure provider credentials, joined advertiser relationships, provider feed pages and source facts.',
    outputs: 'Deduplicated product drafts with provider IDs, official tracking URLs, image/product facts and source diagnostics.',
    success: 'New provider identities are imported once; existing identities are refreshed; all skipped rows have explicit reasons.',
    failure: 'Keep incomplete or unverified candidates out of publication; report provider errors and missing owner-only credentials.',
    safeguards: 'Never import from unapproved networks or non-joined advertisers; never fabricate tracking URLs, facts, stock, price or country eligibility.',
    handoff: 'Product Quality Agent independently evaluates every draft; only its server-side gate can publish.'
  },
  {
    id: 'product-research', intervalMinutes: 24 * 60, trigger: 'scheduled',
    title: 'Daily Global Affiliate Advertiser Discovery',
    purpose: 'Find new advertiser opportunities and category expansion signals from connected provider sources.',
    inputs: 'Connected provider advertiser directories, official programme metadata and prior prospect decisions.',
    outputs: 'Source-confirmed prospect records, official application links, category opportunities and blockers.',
    success: 'New prospects are deduplicated against pending, approved and rejected owner decisions.',
    failure: 'Preserve existing records and report the exact source or pagination failure.',
    safeguards: 'Prospect research only. Never infer a joined relationship, import non-joined products or submit applications.',
    handoff: 'Market Research prepares owner-review proposals; owner handles all applications and approvals.'
  },
  {
    id: 'seo-agent', intervalMinutes: 23 * 60, trigger: 'scheduled',
    title: 'Daily SEO Catalog Audit',
    purpose: 'Audit indexable product and category pages using real catalog facts and measured search data.',
    inputs: 'Published product metadata, public site technical checks, GA4 and Search Console when connected.',
    outputs: 'Prioritized SEO recommendations, measured query/page findings and explicit data gaps.',
    success: 'Every recommendation distinguishes measured search data from unverified keyword ideas.',
    failure: 'Report unavailable analytics or page checks without inventing rankings or search volume.',
    safeguards: 'Read-only. Do not edit products, publish content or claim unmeasured traffic.',
    handoff: 'Developer work requires a separate implementation task; Content may draft only from verified facts.'
  },
  {
    id: 'content-agent', scheduleMode: 'on_demand', trigger: 'on_demand',
    title: 'On-demand Product Content Draft Review',
    purpose: 'Prepare accurate product-specific editorial drafts for real published products.',
    inputs: 'Published products with valid HTTPS affiliate destinations and verified product facts.',
    outputs: 'Copy-ready article, comparison or social drafts with affiliate disclosure placement.',
    success: 'Drafts cite only supplied product facts and identify missing information.',
    failure: 'Return a clear no-content reason when no eligible published product exists.',
    safeguards: 'Draft only. Never publish, message users or invent reviews, discounts, availability or claims.',
    handoff: 'Owner reviews and publishes through a separately authorized channel.'
  },
  {
    id: 'marketing-agent', intervalMinutes: 23 * 60, trigger: 'scheduled',
    title: 'Daily Organic Marketing Growth Review',
    purpose: 'Plan no-cost global organic growth using published products, verified markets and measured engagement.',
    inputs: 'Published catalog, outbound click counts, GA4/Search Console evidence and public trend signals.',
    outputs: 'Country-aware SEO/organic action plan, creative drafts, trend matches and measurable KPIs.',
    success: 'Traffic, engagement, outbound clicks and confirmed commissions remain separate metrics.',
    failure: 'Report missing products, analytics or trend sources; do not fill gaps with estimates.',
    safeguards: 'No paid spend, external posting, messaging or unverified shipping/market claims.',
    handoff: 'SEO receives technical/content opportunities; Content receives factual draft briefs; owner controls publication.'
  },
  {
    id: 'consumer-psychology-agent', scheduleMode: 'on_demand', trigger: 'on_demand',
    title: 'On-demand Ethical Consumer Psychology & Platform Creative Review',
    purpose: 'Improve product clarity, trust and buyer journey using non-sensitive evidence-led hypotheses.',
    inputs: 'Published product facts, aggregate click measurements and owner-approved creative context.',
    outputs: 'Platform-specific creative concepts, A/B test plans and funnel hypotheses.',
    success: 'Each hypothesis is labelled; tests specify one variable and measurable outcomes.',
    failure: 'State which evidence is unavailable; do not infer personal attributes.',
    safeguards: 'No sensitive profiling, vulnerability exploitation, deceptive urgency, fake social proof, posting or spend.',
    handoff: 'Marketing and Content may use the reviewed draft; owner authorizes any external publication.'
  },
  {
    id: 'product-quality-agent', intervalMinutes: 60, trigger: 'scheduled',
    title: 'Continuous Product Quality & Publication Gate',
    purpose: 'Continuously enforce the server-side publication requirements on drafts and already-published products.',
    inputs: 'Product facts, approved network and advertiser records, exact-link verification timestamps, disclosure and current country evidence.',
    outputs: 'Eligible draft publications, invalid publication removals and per-reason blocker counts.',
    success: 'Every published product passes every current gate; failed products remain unpublished.',
    failure: 'Fail closed: retain drafts or unpublish products when a required verification cannot be established.',
    safeguards: 'Never fabricate evidence, approval, timestamps, market availability or product claims.',
    handoff: 'Catalog Ingestion supplies drafts; Affiliate Auditor reports link/compliance issues.'
  },
  {
    id: 'security-auditor', intervalMinutes: 23 * 60, trigger: 'scheduled',
    title: 'Daily Veltora Passive Security Baseline',
    purpose: 'Review the fixed-origin passive security baseline and safe database/storage policy metadata.',
    inputs: 'Allowlisted public route responses and read-only policy/ACL inventory metadata.',
    outputs: 'Bounded findings, limitations and private developer-review handoffs where warranted.',
    success: 'Report states exactly what was and was not inspected.',
    failure: 'Mark unavailable checks as unverified; do not claim a clean bill of health.',
    safeguards: 'Passive/read-only only. No exploit probes, penetration testing, private record access or security-setting changes.',
    handoff: 'Potential remediation is routed for owner/developer review; no automatic security changes.'
  },
  {
    id: 'affiliate-auditor', intervalMinutes: 23 * 60, trigger: 'scheduled',
    title: 'Daily Affiliate Destination Audit',
    purpose: 'Check affiliate programme approval, tracking URL integrity, verification freshness, disclosure and market evidence.',
    inputs: 'Product records, network account status, advertiser programme status and country evidence.',
    outputs: 'Read-only blocker counts and a concise list of affected products.',
    success: 'Each failure category is counted independently; no false positive is treated as verified.',
    failure: 'Report incomplete source data as unverified and preserve records.',
    safeguards: 'Read-only. Do not click affiliate links, alter records or infer approval.',
    handoff: 'Catalog Ingestion or owner resolves source data; Product Quality independently enforces publication.'
  },
  {
    id: 'catalog-manager', scheduleMode: 'on_demand', trigger: 'on_demand',
    title: 'On-demand Catalog Integrity Report',
    purpose: 'Provide an inventory-level quality and duplicate-candidate report.',
    inputs: 'Product inventory and publication states.',
    outputs: 'Totals, missing-field counts and duplicate-title candidates.',
    success: 'Counts match the database snapshot and are labelled as a point-in-time report.',
    failure: 'Return the database read error without partial claims.',
    safeguards: 'Read-only. Never modify or delete catalog records.',
    handoff: 'Catalog Ingestion resolves provider import issues; Product Quality owns publication.'
  },
  {
    id: 'analytics-agent', intervalMinutes: 23 * 60, trigger: 'scheduled',
    title: 'Daily Affiliate Analytics & Commission Sync',
    purpose: 'Synchronize provider commission records and report the measurable acquisition-to-commission funnel.',
    inputs: 'Official connected commission API, tracked outbound clicks and read-only GA4/Search Console data.',
    outputs: 'Provider transaction statuses, click summaries and approved commission totals.',
    success: 'Pending, rejected and approved transactions remain distinct; corrections are preserved.',
    failure: 'Report provider sync status and do not treat missing data as zero earnings.',
    safeguards: 'No invented conversions or revenue; pending transactions are not withdrawable income.',
    handoff: 'CEO Orchestrator uses the report for prioritization; owner checks payout status with the network.'
  },
  {
    id: 'ceo-orchestrator', intervalMinutes: 23 * 60, trigger: 'scheduled',
    title: 'Daily CEO Growth & Operations Command',
    purpose: 'Coordinate business priorities and delegate only relevant specialist work.',
    inputs: 'Catalog, approved networks, analytics, readiness, blockers and recent specialist task results.',
    outputs: 'Read-only operating snapshot, prioritized next actions and deduplicated specialist handoffs.',
    success: 'Delegations have a clear purpose, owner, measurable outcome and no duplicate active task.',
    failure: 'Surface blocked dependencies and retain the task for bounded retry or owner review.',
    safeguards: 'No publishing, spending, advertiser contact, application submission or approval changes.',
    handoff: 'Delegate to the relevant ready specialist; owner retains all network and external-account decisions.'
  }
]);

function buildAgentEventCommand(event) {
  if (!event || !event.id) throw new TypeError('A valid agent event is required.');
  const cadence = event.trigger === 'on_demand'
    ? 'On demand only; never auto-enqueue.'
    : 'Every ' + Math.floor(Number(event.intervalMinutes) || 0) + ' minute(s), subject to agent readiness and duplicate-task suppression.';
  return [
    String(event.purpose || '').trim(),
    '',
    'EVENT RUNBOOK',
    'Event: ' + event.id,
    'Trigger: ' + event.trigger,
    'Cadence: ' + cadence,
    'Inputs: ' + event.inputs,
    'Expected outputs: ' + event.outputs,
    'Success criteria: ' + event.success,
    'Failure handling: ' + event.failure,
    'Safety gates: ' + event.safeguards,
    'Handoff: ' + event.handoff
  ].join('\n');
}

module.exports = { AGENT_EVENTS, buildAgentEventCommand };
