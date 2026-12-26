'use strict';

function clean(value, max = 240) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function buildOrganicGrowthFallback(products = [], clicks = 0, googleReport = {}, siteUrl = 'https://veltora-global.vercel.app') {
  const safeProducts = (Array.isArray(products) ? products : [])
    .filter(item => item && clean(item.title, 180) && /^https:\/\//i.test(String(item.affiliate_url || '')))
    .slice(0, 8)
    .map(item => ({
      id: clean(item.id, 100),
      title: clean(item.title, 180),
      category: clean(item.category || 'General', 100),
      description: clean(item.description, 220),
      seller: clean(item.partner_name || 'Partner seller', 100),
      marketEvidenceStatus: clean(item.market_evidence_status || 'not_supplied', 40),
      verifiedMarketCount: Math.max(0, Number(item.verified_market_count) || 0),
      verifiedMarketCodes: Array.isArray(item.verified_market_codes) ? item.verified_market_codes.filter(code => /^[A-Z]{2}$/.test(String(code))).slice(0, 16) : []
    }));

  const measuredClicks = Number.isFinite(Number(clicks)) ? Math.max(0, Math.floor(Number(clicks))) : 0;
  const base = String(siteUrl || 'https://veltora-global.vercel.app').replace(/\/+$/, '');
  const lines = [
    'ORGANIC GROWTH OPERATING PLAN — TEMPLATE FALLBACK / OWNER REVIEW',
    'Evidence boundary: this plan uses only currently published product records, current per-product merchant service-area evidence, tracked outbound-click counts and Google read-only rows supplied to the agent. Keyword phrases below are ideas, not measured search-volume data.',
    'Published products with HTTPS affiliate destinations reviewed: ' + safeProducts.length + '.',
    'Tracked affiliate outbound clicks in the last 7 days: ' + measuredClicks + '. These are clicks, not visits, orders or commissions.',
    'Google analytics evidence status: ' + clean(googleReport.status || 'not supplied', 80) + '.'
  ];

  if (googleReport.status !== 'connected') {
    lines.push('Measurement gap: GA4/Search Console read-only evidence is unavailable. Do not report sessions, users, rankings, impressions or search volume until the relevant source is connected.');
  } else {
    lines.push('Google read-only data is connected; use only the returned GA4/Search Console rows as measured evidence. No unreturned metrics may be inferred.');
    if (googleReport.source) lines.push('Google data source: ' + clean(googleReport.source, 100) + (googleReport.generatedAt ? '; generated at: ' + clean(googleReport.generatedAt, 40) : '') + '.');
    const ga4Rows = Array.isArray(googleReport.ga4?.rows) ? googleReport.ga4.rows.slice(0, 8) : [];
    const searchRows = Array.isArray(googleReport.searchConsole?.rows) ? googleReport.searchConsole.rows.slice(0, 8) : [];
    if (ga4Rows.length) lines.push('GA4 channel evidence (reported rows only): ' + JSON.stringify(ga4Rows));
    if (searchRows.length) lines.push('Search Console query evidence (reported rows only): ' + JSON.stringify(searchRows));
    if (!ga4Rows.length && !searchRows.length) lines.push('The connected source returned no channel/query rows in this snapshot; do not infer traffic or search demand.');
  }

  lines.push('', '1. PRODUCT-LEVEL SEARCH INTENT AND ON-PAGE WORK');
  for (const product of safeProducts) {
    const intent = product.title + ' features and use cases';
    lines.push(
      '• ' + product.title + ' (' + product.category + ')',
      '  Search-intent ideas: ' + intent + '; ' + product.title + ' product details; ' + product.category + ' software/product comparison. (Ideas only; not volume-validated.)',
      '  Title draft: ' + product.title + ' — Features and Seller Details | Veltora Global',
      '  Description draft: Review verified details for ' + product.title + '. Compare the available information and check the partner seller\'s terms before purchasing.',
      '  Current merchant service-area evidence: ' + (product.marketEvidenceStatus === 'verified' && product.verifiedMarketCount > 0 ? product.verifiedMarketCount + ' country/territory codes (' + product.verifiedMarketCodes.join(', ') + (product.verifiedMarketCount > product.verifiedMarketCodes.length ? ', plus ' + (product.verifiedMarketCount - product.verifiedMarketCodes.length) + ' more' : '') + '). This does not guarantee postal-code delivery or stock.' : 'not confirmed in this run; do not claim market eligibility.'),
      '  Internal link: use the live catalog route with a verified selected-market parameter; do not publish a bare product-ID URL that may not resolve for a market.',
      '  Content rule: use only the current product description and merchant facts; do not add unsupported price, rating, availability, shipping, performance or discount claims.'
    );
  }

  lines.push('', '2. USEFUL EDITORIAL / COMPARISON CONTENT QUEUE');
  const lead = safeProducts.slice(0, 3);
  if (lead.length) {
    lead.forEach((product, index) => {
      lines.push((index + 1) + '. ' + product.category + ': how to evaluate ' + product.title + ' — explain decision criteria, list verified facts, disclose unknowns, and link to the product page.');
    });
  } else {
    lines.push('No eligible published product records were supplied; do not invent product-led articles.');
  }
  lines.push('Editorial quality gate: each article must answer a real buyer question, cite the merchant/product facts used, disclose affiliate relationships, and add information beyond a rewritten product title.');

  lines.push('', '3. CHANNEL-NATIVE DRAFTS — NOT PUBLISHED');
  for (const product of lead) {
    lines.push(
      'Facebook / Instagram draft: “Considering ' + product.title + '? Explore the listed details in ' + product.category + ', compare the information that is available, and review the partner seller\'s terms before you decide.”',
      'Pinterest pin draft: “' + product.title + ': product details and buyer checklist” — link only to the verified Veltora product page after selecting a market where the product is currently available.',
      'YouTube Shorts draft: Hook: “What should you check before choosing ' + product.title + '?” Show only the published listing facts, name one thing the page does not verify, then invite viewers to review the seller\'s terms on Veltora Global.'
    );
  }
  lines.push('All channel copy is draft-only. No social account is accessed, no post or message is sent, and no paid campaign is started.');

  lines.push('', '4. SEVEN-DAY EXECUTION SEQUENCE');
  lines.push(
    'Day 1 — review the highest-priority published product page for factual title, description, image alt text and affiliate disclosure; KPI: number of verified page fixes.',
    'Day 2 — improve one category-to-product internal-link path using existing published pages; KPI: internal links added and crawlable destination pages.',
    'Day 3 — prepare one genuinely useful comparison/buyer guide from verified facts; KPI: editorial review passed (not impressions claimed).',
    'Day 4 — prepare one Pinterest visual brief and one short-video storyboard; KPI: drafts completed and disclosure included.',
    'Day 5 — prepare one community-answer outline that directly answers a real question without dropping unsolicited links; KPI: usefulness and policy review passed.',
    'Day 6 — review available Search Console queries and landing pages; if unavailable, record the gap rather than estimating traffic.',
    'Day 7 — compare qualified sessions, engaged sessions, outbound clicks and approved commissions only where each source reports them; KPI: source-backed week-over-week comparison.'
  );

  lines.push('', '5. KPI DEFINITIONS');
  lines.push(
    'Qualified sessions / users: GA4-reported sessions/users, not affiliate clicks.',
    'Search visibility: Search Console impressions, clicks, CTR and average position for the reported date range only.',
    'Affiliate intent: Veltora-tracked outbound clicks.',
    'Revenue outcome: network-confirmed approved commissions; pending transactions are not earnings.',
    'Do not combine these metrics or present clicks as visitors, sales or commissions.'
  );

  lines.push('', '6. GLOBAL MARKET AND TRUST RULES');
  lines.push(
    'Do not claim worldwide availability. Show country eligibility only when current merchant/network evidence confirms it.',
    'Keep affiliate disclosures visible near seller-directed actions. The partner seller controls checkout, payment and delivery.',
    'No fake traffic, bought engagement, spam, fake reviews, fabricated backlinks, unsolicited outreach, deceptive urgency or sensitive audience profiling.'
  );

  lines.push('', '7. BLOCKERS THAT REQUIRE EXTERNAL AUTHORIZATION OR EVIDENCE');
  if (googleReport.status !== 'connected') lines.push('• Read-only Google Search Console and GA4 credentials/property access are not available to this run.');
  if (googleReport.snapshot && googleReport.liveApiStatus === 'not_configured') lines.push('• Live Google API service-account access is not configured; this run used the dated OpenSEO snapshot and labels it as a snapshot rather than live API data.');
  lines.push('• Social publishing remains unavailable until an official platform connection and owner-approved permissions exist.');
  lines.push('• Any advertiser application, new network approval or commercial outreach remains an owner decision.');
  lines.push('• AI-generated expansion is unavailable when no free-provider credential is configured; this fallback is deterministic and does not incur paid API usage.');
  lines.push('', 'STATUS: Prepared draft plan only. No products, categories, metadata, published pages, external accounts or advertising settings were changed.');
  return lines.join('\n');
}

module.exports = { buildOrganicGrowthFallback };
