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
  return /^international-localization-agent$/.test(String(value || ''));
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
  return [
    'DYNAMIC SPECIALIST EXECUTION — TEMPLATE MODE (no configured free AI provider returned a response).',
    'Agent: ' + String(control?.display_name || control?.id || 'Business specialist'),
    'Task: ' + String(command || '').slice(0, 1200),
    'Evidence snapshot: ' + JSON.stringify(evidence),
    'Capabilities: ' + (Array.isArray(control?.capabilities) ? control.capabilities.join(', ') : 'none'),
    'The worker retrieved current business records and completed a deterministic evidence inventory. No strategic claims are made without a configured inference provider.',
    'Next action: configure an available zero-cost AI provider credential in the server environment if narrative analysis is required. No paid provider was enabled.'
  ].join('\n\n');
}

module.exports = {
  DYNAMIC_AGENT_PROFILES,
  getUncoveredDynamicProfiles,
  isDynamicAgentId,
  buildDynamicAgentMessages,
  buildDynamicAgentFallback
};
