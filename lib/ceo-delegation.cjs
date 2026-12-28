'use strict';
const MAX_DELEGATIONS = 12;
function buildCeoDelegationPlan(command) {
  const value = String(command || '').toLowerCase();
  const plan = [];
  const add = (agentId, title, taskCommand) => {
    if (plan.length < MAX_DELEGATIONS && !plan.some(item => item.agentId === agentId)) plan.push({ agentId, title, command: taskCommand });
  };
  // The scheduled CEO runbook is a business-wide operating cycle, not a
  // keyword-only chat request. It must independently activate the specialist
  // roster so the owner never has to name agents one by one.
  if (/(Hourly CEO Growth & Operations Command|CEO OPERATIONS SNAPSHOT|global operations)/i.test(value)) {
    add('catalog-ingestion-agent','CEO cycle: refresh approved affiliate product feeds','Refresh connected, joined and approved advertiser feeds. Import only genuine provider-backed products as drafts; resume pagination and deduplicate. Report exact counts, skips and feed errors. Never fabricate facts, prices, commission, stock or approvals.');
    add('product-quality-agent','CEO cycle: enforce the strict publication gate','Recheck every product against all existing publication gates. Publish only records passing every gate; unpublish records that fail. Return exact product IDs and reason codes. Never weaken a gate or invent evidence.');
    add('product-research','CEO cycle: discover approved-market opportunities','Review official connected-network advertiser and product opportunities. Distinguish joined, pending and unjoined programmes. Save source-backed prospects for owner review; do not apply or import unjoined products.');
    add('affiliate-auditor','CEO cycle: audit affiliate and country evidence','Audit exact HTTPS tracking destinations, approved network/programme state, disclosure and current country evidence. Return exact affected IDs and reason codes; do not click links or change credentials.');
    add('catalog-manager','CEO cycle: reconcile catalog integrity','Reconcile product totals, published/draft counts, category coverage, duplicates and missing facts/images/links. Report exact record IDs and counts; do not fabricate or mutate provider facts.');
    add('market-research','CEO cycle: review advertiser and partner pipeline','Review connected-network advertiser prospects and current approved relationships. Identify the next evidence-backed partner opportunities and owner-only approval blockers. Do not contact advertisers or submit applications.');
    add('seo-agent','CEO cycle: improve organic search readiness','Audit indexability, sitemap, metadata, structured data, internal links and real Search Console evidence. Return prioritized route-level fixes; distinguish measured performance from hypotheses.');
    add('traffic-growth','CEO cycle: coordinate qualified organic traffic','Analyze available traffic/search evidence and published product appeal. Prepare measurable organic channel experiments and specialist handoffs; no paid spend, fake traffic or external publishing.');
    add('marketing-agent','CEO cycle: coordinate global organic marketing','Build a measurable multi-channel organic growth plan from verified product facts and real demand evidence. Prepare platform-native drafts and KPI targets; no paid spend or external posting.');
    add('analytics-agent','CEO cycle: reconcile clicks and commissions','Reconcile GA4/Search Console when connected, outbound clicks and official network conversions. Separate visitors, clicks, sales and commissions; identify attribution gaps without inventing revenue.');
    add('business-intelligence-agent','CEO cycle: update business intelligence and strategy','Create or refresh the evidence-backed business snapshot, compare historical metrics, identify the highest-impact blockers and return ranked agent-owned actions. Read-only; no spending or external approvals.');
  }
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
