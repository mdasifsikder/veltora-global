'use strict';
const MAX_DELEGATIONS = 10;
function buildCeoDelegationPlan(command) {
  const value = String(command || '').toLowerCase();
  const plan = [];
  const add = (agentId, title, taskCommand) => {
    if (plan.length < MAX_DELEGATIONS && !plan.some(item => item.agentId === agentId)) plan.push({ agentId, title, command: taskCommand });
  };
  if (/(product|catalog|availability|shipping|delivery|পণ্য|ক্যাটালগ|দেশভিত্তিক|ডেলিভারি)/i.test(value)) {
    add('catalog-ingestion-agent','CEO handoff: refresh approved product feeds and evidence','Refresh connected, joined and approved advertiser feeds. Import only genuinely new provider-backed products as drafts; refresh exact provider tracking-link timestamps and country evidence where confirmed; deduplicate safely and report exact skips. Never invent facts, prices, commission, stock, availability or approvals.');
    add('product-quality-agent','CEO handoff: validate and publish eligible products','Recheck every product against every strict publication gate after feed/evidence refresh. Automatically publish only records passing all gates; unpublish records that fail; return exact product IDs and reason codes. Never weaken a gate or invent missing evidence.');
    add('product-research','CEO handoff: research product and market evidence gaps','Investigate product and country-market blockers using connected official network and merchant sources. Return source-backed findings and exact affected product IDs; distinguish unavailable from unknown. Do not invent products, prices, stock, shipping or approvals.');
    add('affiliate-auditor','CEO handoff: audit affiliate destinations and approval evidence','Audit product destinations, exact-link verification freshness, approved network and advertiser programme, disclosure and current country evidence. Return exact product IDs and actionable reason codes; do not click tracking links or modify credentials.');
    add('catalog-manager','CEO handoff: reconcile catalog integrity after ingestion','Reconcile total, new, refreshed, duplicate, published and held product records after ingestion and quality checks. Identify exact IDs with incomplete facts, images, categories or invalid metadata. Read-only; do not invent or mutate provider facts.');
  }
  if (/(seo|traffic|marketing|growth|content|organic|এসইও|ট্রাফিক|মার্কেটিং|কনটেন্ট)/i.test(value)) {
    add('marketing-agent','CEO handoff: daily organic growth execution plan','Run a measurable organic growth review using published products and verified data. Identify search intent, country-market constraints, content gaps, internal-link opportunities and no-cost actions. Produce an owner-review checklist with KPIs; do not publish, spend or contact users.');
    add('seo-agent','CEO handoff: technical and on-page SEO review','Audit indexable pages, product/category metadata, sitemap coverage, robots, canonical tags, structured data and internal links. Return prioritized page-level fixes with evidence; do not invent search performance data.');
    add('analytics-agent','CEO handoff: traffic, funnel and conversion diagnosis','Analyze available analytics, tracked outbound clicks and provider-confirmed conversions. Identify unavailable data sources; diagnose funnel drop-offs only where measured; separate facts from hypotheses and give measurable next actions.');
  }
  if (/(affiliate|advertiser|brand|partner|network|company|অ্যাফিলিয়েট|ব্র্যান্ড|কোম্পানি|নেটওয়ার্ক)/i.test(value)) {
    add('market-research','CEO handoff: advertiser and partner readiness','Review available advertiser prospects and approved affiliate relationships. Identify evidence-backed next steps; do not contact brands or submit applications.');
  }
  if (/(consumer psychology|buyer psychology|customer psychology|ক্রেতার মনস্তত্ত্ব|ভোক্তার আচরণ)/i.test(value)) {
    add('consumer-psychology-agent','CEO handoff: ethical buyer journey review','Review aggregate, non-sensitive product engagement and page clarity. Return evidence-based buyer objections and ethical UX improvements; no sensitive profiling, deception or external publishing.');
  }
  return plan;
}
module.exports = { buildCeoDelegationPlan };
