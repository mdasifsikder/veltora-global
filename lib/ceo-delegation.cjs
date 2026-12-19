const MAX_DELEGATIONS = 4;

function buildCeoDelegationPlan(command) {
  const value = String(command || '').toLowerCase();
  const plan = [];
  const add = (agentId, title, taskCommand) => {
    if (plan.length < MAX_DELEGATIONS && !plan.some(item => item.agentId === agentId)) {
      plan.push({ agentId, title, command: taskCommand });
    }
  };

  if (/(product|catalog|availability|shipping|delivery|পণ্য|ক্যাটালগ|দেশভিত্তিক|ডেলিভারি)/i.test(value)) {
    add('product-research', 'CEO handoff: product and market evidence', 'Review real provider product opportunities and country-market evidence. Return exact source-backed findings; do not invent products, prices, stock or delivery promises.');
    add('affiliate-auditor', 'CEO handoff: affiliate link verification', 'Audit existing published affiliate destinations and provider tracking evidence. Report invalid, expired or unverified links; do not self-click or modify credentials.');
  }
  if (/(seo|traffic|marketing|growth|content|organic|এসইও|ট্রাফিক|মার্কেটিং|কনটেন্ট)/i.test(value)) {
    add('seo-agent', 'CEO handoff: technical SEO review', 'Audit current indexable pages, metadata, sitemap, robots and technical SEO. Report verifiable findings and safe recommendations; do not publish content.');
    add('analytics-agent', 'CEO handoff: traffic and conversion analysis', 'Analyze recorded affiliate clicks and provider-confirmed conversions. Separate measured data from hypotheses and report actionable findings.');
  }
  if (/(affiliate|advertiser|brand|partner|network|company|অ্যাফিলিয়েট|ব্র্যান্ড|কোম্পানি|নেটওয়ার্ক)/i.test(value)) {
    add('market-research', 'CEO handoff: advertiser and partner readiness', 'Review available advertiser prospects and approved affiliate relationships. Identify evidence-backed next steps; do not contact brands or submit applications.');
  }
  return plan;
}

module.exports = { buildCeoDelegationPlan };
