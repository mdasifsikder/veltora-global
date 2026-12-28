'use strict';

const DYNAMIC_AGENT_PROFILES = Object.freeze([
  {
    id: 'international-localization-agent',
    display_name: 'International Market Localization Agent',
    description: 'Read-only specialist for global-market localization. Reviews existing published and draft products, verified merchant country evidence, site country/currency configuration, category coverage and available search/traffic evidence. Produces country-language and currency localization priorities grounded in available evidence. It never claims merchant shipping, stock, local prices or legal compliance without a source, and never changes the storefront or spends money.',
    capabilities: [
      'country_language_localization_research',
      'country_currency_content_review',
      'international_category_coverage_analysis',
      'country_evidence_gap_prioritization'
    ],
    command: 'Review Veltora Global international localization readiness using current database evidence. Compare product country evidence, category coverage, country/currency configuration and available analytics. Produce prioritized country-language opportunities and exact evidence gaps. Do not change UI, prices, product facts, availability claims or site settings.'
  }
]);

function getUncoveredDynamicProfiles(agentSettings = []) {
  const rows = Array.isArray(agentSettings) ? agentSettings : [];
  const covered = new Set(rows.flatMap(row => Array.isArray(row.capabilities) ? row.capabilities : []));
  return DYNAMIC_AGENT_PROFILES.filter(profile =>
    profile.capabilities.some(capability => !covered.has(capability)) &&
    !rows.some(row => row.id === profile.id)
  );
}

function isDynamicAgentId(value) {
  const id = String(value || '');
  return DYNAMIC_AGENT_PROFILES.some(profile => profile.id === id) || /^dynamic-[a-z0-9]+(?:-[a-z0-9]+){1,6}$/.test(id);
}

function buildDynamicAgentMessages(control, command, evidence) {
  const capabilities = Array.isArray(control?.capabilities) ? control.capabilities : [];
  const system = [
    'You are a Veltora Global specialist agent executing a bounded, evidence-based business task.',
    'Role: ' + String(control?.display_name || control?.id || 'Business specialist'),
    'Mandate: ' + String(control?.description || 'Read-only business analysis.'),
    'Capabilities: ' + capabilities.join(', '),
    'Rules: use only supplied evidence; clearly label missing data and hypotheses; never fabricate products, prices, stock, shipping, country availability, commissions, sales, traffic, rankings or approvals.',
    'Do not modify code, database records, product publication, storefront UI, design, URLs, network credentials, affiliate applications, social accounts or external services. Do not spend money or publish externally.',
    'Return: executive finding, evidence reviewed, exact blockers, prioritized actions, owner-only approvals, measurable next-run checks.'
  ].join('\n');
  const user = 'TASK:\n' + String(command || '').slice(0, 3000) +
    '\n\nCURRENT VERIFIED BUSINESS EVIDENCE (JSON):\n' + JSON.stringify(evidence).slice(0, 18000);
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}

function buildDynamicAgentFallback(control, command, evidence) {
  const catalog = evidence?.catalog || {};
  const categories = Object.entries(catalog.published_category_counts || {});
  const approvedNetworks = (evidence?.affiliate_networks || []).filter(item => item.enabled === true && item.status === 'approved');
  const findings = [];
  const actions = [];
  findings.push('Catalog evidence: ' + Number(catalog.total_returned || 0) + ' products reviewed; ' + Number(catalog.published || 0) + ' published and ' + Number(catalog.drafts || 0) + ' held as drafts.');
  if (categories.length <= 1 && Number(catalog.published || 0) > 0) {
    findings.push('Category concentration: all published products are concentrated in ' + (categories[0]?.[0] || 'one recorded category') + '. This is a genuine breadth gap, not evidence of demand in other categories.');
    actions.push('Prioritize approved partner programmes in additional categories before creating localized landing pages for categories with no eligible products.');
  } else if (categories.length > 1) {
    findings.push('Published category coverage: ' + categories.length + ' distinct categories are represented in the current product snapshot.');
  }
  findings.push('Current country evidence: ' + Number(catalog.products_with_current_market_evidence || 0) + ' products, ' + Number(catalog.current_market_evidence_rows || 0) + ' current evidence rows across ' + Number(catalog.verified_country_count || 0) + ' verified country/territory codes.');
  if (Number(catalog.products_with_current_market_evidence || 0) < Number(catalog.published || 0)) {
    findings.push('Some published products lack current country evidence in this snapshot; the strict Product Quality gate should keep them unpublished until evidence is refreshed.');
  }
  findings.push('Approved enabled affiliate networks: ' + approvedNetworks.length + '. Outbound clicks in 30 days: ' + Number(evidence?.outbound_clicks_30d || 0) + '. Conversion ledger records: ' + Number(evidence?.conversion_records_30d || 0) + '.');
  if (approvedNetworks.length <= 1) actions.push('Diversify only through advertiser programmes that the owner has genuinely joined and approved; the CEO must not submit applications.');
  if (Number(evidence?.outbound_clicks_30d || 0) > 0 && Number(evidence?.conversion_records_30d || 0) === 0) {
    findings.push('Attribution gap: clicks are recorded but no conversion rows are present in the 30-day ledger. This does not prove there were no sales.');
    actions.push('Analytics Agent should reconcile official CJ transaction reporting and click attribution; keep clicks, conversions and approved commissions as separate metrics.');
  }
  actions.push('Prepare country-language content only for products with current merchant evidence; never infer shipping, local price, stock or delivery from a country code alone.');
  actions.push('Currency-selector configuration was not part of this evidence query and remains unverified; do not report it as checked.');
  return [
    'DYNAMIC SPECIALIST EXECUTION — DETERMINISTIC EVIDENCE MODE (no configured free AI provider returned a response).',
    'Agent: ' + String(control?.display_name || control?.id || 'Business specialist'),
    'Task: ' + String(command || '').slice(0, 1200),
    'VERIFIED FINDINGS:',
    ...findings.map((item, index) => (index + 1) + '. ' + item),
    'PRIORITIZED ACTIONS:',
    ...actions.map((item, index) => (index + 1) + '. ' + item),
    'Capabilities: ' + (Array.isArray(control?.capabilities) ? control.capabilities.join(', ') : 'none'),
    'The worker retrieved current business records and completed deterministic analysis. No unverified strategic claims or external actions were made.',
    'AI mode: template/deterministic only. No paid provider was enabled.'
  ].join('\n\n');
}

module.exports = {
  DYNAMIC_AGENT_PROFILES,
  getUncoveredDynamicProfiles,
  isDynamicAgentId,
  buildDynamicAgentMessages,
  buildDynamicAgentFallback
};
