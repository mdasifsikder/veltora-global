'use strict';

function buildAgentReadinessReport(agents = []) {
  const blocked = (Array.isArray(agents) ? agents : [])
    .filter(agent => agent && (agent.enabled !== true || agent.integration_status !== 'ready'))
    .sort((a, b) => String(a.display_name || a.id).localeCompare(String(b.display_name || b.id)));
  if (!blocked.length) return 'All configured agents are enabled and integration-ready.';
  const lines = blocked.map(agent => {
    const name = String(agent.display_name || agent.id || 'Unnamed agent').slice(0, 100);
    const status = String(agent.integration_status || 'unknown').slice(0, 40);
    const reason = String(agent.description || 'No readiness explanation is configured.').replace(/\s+/g, ' ').trim().slice(0, 500);
    return '- ' + name + ' [' + status + (agent.enabled === true ? ', enabled' : ', paused') + ']: ' + reason;
  });
  return 'Agents awaiting a required connection, scoped approval or applicable workflow (' + blocked.length + '):\n' + lines.join('\n') +
    '\nSafety: do not enable an agent or perform external actions until its stated prerequisite is genuinely satisfied.';
}

module.exports = { buildAgentReadinessReport };
