const MAX_DELEGATIONS = 5;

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
    add('marketing-agent', 'CEO handoff: daily organic growth execution plan', 'Run a measurable organic growth review using available published products and verified data. Identify target search intent, country-market constraints, content gaps, internal-link opportunities and specific no-cost actions. Produce an owner-review execution checklist with KPIs; do not publish, spend or contact users.');
    add('seo-agent', 'CEO handoff: technical and on-page SEO review', 'Audit indexable pages, product/category metadata, sitemap coverage, robots, canonical tags, structured data and internal links. Return prioritized page-level fixes with evidence; do not invent search performance data.');
    add('analytics-agent', 'CEO handoff: traffic, funnel and conversion diagnosis', 'Analyze available analytics, tracked outbound clicks and provider-confirmed conversions. Explicitly identify unavailable data sources. Diagnose funnel drop-offs only where measured; separate facts from hypotheses and give measurable next actions.');
  }
  if (/(affiliate|advertiser|brand|partner|network|company|অ্যাফিলিয়েট|ব্র্যান্ড|কোম্পানি|নেটওয়ার্ক)/i.test(value)) {
    add('market-research', 'CEO handoff: advertiser and partner readiness', 'Review available advertiser prospects and approved affiliate relationships. Identify evidence-backed next steps; do not contact brands or submit applications.');
  }
  return plan;
}

module.exports = { buildCeoDelegationPlan };
