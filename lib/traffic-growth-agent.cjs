'use strict';

const SPECIALIST_HANDOFFS = Object.freeze([
  {
    agentId: 'seo-agent',
    title: 'Traffic Growth: Search Visibility & Technical SEO',
    command: 'TRAFFIC GROWTH HANDOFF — audit published Veltora pages, sitemap/indexability, title and description gaps, internal links, structured data and Search Console opportunities. Return prioritized, exact-route recommendations backed by current evidence. Do not change metadata or publish pages.'
  },
  {
    agentId: 'content-agent',
    title: 'Traffic Growth: Helpful Buyer Guides & Channel Drafts',
    command: 'TRAFFIC GROWTH HANDOFF — prepare useful buyer guides, comparisons, FAQs and platform-native Pinterest/short-video/social drafts from verified published products only. Include affiliate disclosures and source facts. Draft only; do not publish or access external accounts.'
  },
  {
    agentId: 'marketing-agent',
    title: 'Traffic Growth: Organic Distribution & KPI Review',
    command: 'TRAFFIC GROWTH HANDOFF — prepare a source-backed organic distribution plan for search, Pinterest, YouTube Shorts, social, community answers and opt-in referrals. Identify the next test, audience intent, CTA and KPI for each channel. Draft only; no messages, posts, ads or spend.'
  }
]);

function clean(value, max = 180) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function buildTrafficGrowthPlan({
  products = [],
  clicks7d = 0,
  clicks28d = 0,
  conversions = [],
  googleReport = {},
  trendReport = {},
  siteUrl = 'https://veltora-global.vercel.app'
} = {}) {
  const eligible = (Array.isArray(products) ? products : [])
    .filter(p => p && p.is_published === true && clean(p.title) && /^https:\/\//i.test(String(p.affiliate_url || '')))
    .slice(0, 12)
    .map(p => ({
      id: clean(p.id, 100),
      title: clean(p.title),
      category: clean(p.category || 'General', 100),
      description: clean(p.description, 220),
      seller: clean(p.partner_name || 'Partner seller', 100),
      verifiedMarketCount: Math.max(0, Number(p.verified_market_count) || 0),
      verifiedMarketCodes: Array.isArray(p.verified_market_codes) ? p.verified_market_codes.filter(code => /^[A-Z]{2}$/.test(String(code))).slice(0, 16) : [],
      marketEvidenceStatus: clean(p.market_evidence_status || 'not_supplied', 40)
    }));
  const approved = (Array.isArray(conversions) ? conversions : []).filter(x => x && x.status === 'approved').length;
  const pending = (Array.isArray(conversions) ? conversions : []).filter(x => x && x.status === 'pending').length;
  const base = String(siteUrl || 'https://veltora-global.vercel.app').replace(/\/+$/, '');
  const lines = [
    'VELTORA GLOBAL — TRAFFIC GROWTH AGENT',
    'Mission: grow qualified, genuine visitors and buyer-intent discovery through sustainable organic channels.',
    'Run mode: continuous research, prioritization, draft preparation and KPI review. No paid spend or external publishing.',
    'Evidence: ' + eligible.length + ' published products with HTTPS affiliate destinations reviewed.',
    'Tracked affiliate outbound clicks: ' + Math.max(0, Number(clicks7d) || 0) + ' in 7 days; ' + Math.max(0, Number(clicks28d) || 0) + ' in 28 days. These are outbound clicks, not site visits.',
    'Provider-confirmed conversions in supplied ledger: ' + approved + ' approved; ' + pending + ' pending. Pending is not earnings.',
    'Google read-only analytics: ' + clean(googleReport.status || 'not supplied', 80) + (googleReport.source ? ' via ' + clean(googleReport.source, 100) : '') + (googleReport.generatedAt ? ' (snapshot: ' + clean(googleReport.generatedAt, 40) + ')' : '') + '.',
    ...(Array.isArray(googleReport.ga4?.rows) && googleReport.ga4.rows.length ? ['GA4 channel evidence: ' + JSON.stringify(googleReport.ga4.rows.slice(0, 8))] : []),
    ...(Array.isArray(googleReport.searchConsole?.rows) && googleReport.searchConsole.rows.length ? ['Search Console query evidence: ' + JSON.stringify(googleReport.searchConsole.rows.slice(0, 8))] : []),
    'Trend research: ' + clean(trendReport.source || 'not run', 100) + '; ' + Math.max(0, Number(trendReport.trends_collected) || 0) + ' signals collected; ' + Math.max(0, Number(trendReport.exact_product_matches) || 0) + ' matched to existing product records. Trend signals do not authorize product creation.',
    '',
    '1. SEARCH ENGINE DISCOVERY',
    'Prioritize crawlable category and product routes, descriptive page titles, accurate meta descriptions, canonical URLs, image alt text, internal links, sitemap coverage and useful FAQ content. Use Search Console query/page/country data only when connected; label all unmeasured phrases as hypotheses.',
    '2. HELPFUL CONTENT THAT EARNS SEARCH INTENT',
    'Build original buyer guides, comparison explainers, setup/use-case tutorials and FAQs that answer real questions. Each article must add decision value beyond a rewritten product title, cite current merchant facts and disclose affiliate relationships.',
    '3. VISUAL DISCOVERY',
    'Prepare Pinterest pin concepts with descriptive titles, useful captions and accurate image alt text. Prepare YouTube Shorts/TikTok storyboards with a useful hook, verified listing facts, a limitation/unknown and a clear page-level CTA. Drafts only until official account authorization exists.',
    '4. SOCIAL DISTRIBUTION',
    'Prepare channel-native Facebook and Instagram posts. Do not mass-post identical copy, scrape followers, buy engagement, impersonate users or send unsolicited DMs. Publish only through an owner-connected official account with explicit authorization.',
    '5. COMMUNITY & REFERRAL DISCOVERY',
    'Identify relevant public questions and prepare genuinely helpful answers without unsolicited link drops. Suggest shareable category guides and opt-in referral/email ideas only where a real, compliant feature exists. Never scrape addresses or add people without consent.',
    '6. GLOBAL MARKET RELEVANCE',
    'Localize language, currency and content only where supported by actual country/merchant evidence. Do not claim a product ships worldwide or is available in a country without current proof.',
    '',
    '7. PRODUCT-LED PRIORITY QUEUE'
  ];
  if (eligible.length) {
    eligible.slice(0, 8).forEach((p, i) => {
      lines.push(
        (i + 1) + '. ' + p.title + ' (' + p.category + ') — ' + (p.description || 'Use only verified listing facts; request missing facts rather than inventing them.'),
        '   Search-intent ideas (not volume-validated): ' + p.title + ' features; ' + p.title + ' buyer guide; ' + p.category + ' comparison.',
        '   Current merchant/network service-area evidence: ' + (p.marketEvidenceStatus === 'verified' && p.verifiedMarketCount > 0 ? p.verifiedMarketCount + ' country/territory codes (' + p.verifiedMarketCodes.join(', ') + (p.verifiedMarketCount > p.verifiedMarketCodes.length ? ', plus ' + (p.verifiedMarketCount - p.verifiedMarketCodes.length) + ' more' : '') + '). This does not guarantee postal-code delivery or stock.' : 'not confirmed for this product in this run; do not claim availability.'),
        '   Destination: ' + base + ' — use the canonical live product route after confirming its market selector and availability.'
      );
    });
  } else {
    lines.push('No eligible published product with an HTTPS affiliate destination was supplied. Do not create product-led campaigns or invent listings; prioritize useful category-level discovery and resolve the verified supply bottleneck.');
  }
  lines.push(
    '',
    '8. SEVEN-DAY TEST CYCLE',
    'Day 1: review search indexability and the highest-intent landing pages. KPI: verified crawl/indexability fixes.',
    'Day 2: improve one category-to-product internal-link path. KPI: crawlable internal links and landing-page engagement.',
    'Day 3: draft one substantial buyer guide with sources and affiliate disclosure. KPI: editorial quality gate passed.',
    'Day 4: prepare Pinterest creative and one short-video storyboard. KPI: platform-ready drafts, not claimed views.',
    'Day 5: prepare helpful community answers and an opt-in sharing concept. KPI: useful answers approved; no unsolicited outreach.',
    'Day 6: compare GA4 organic sessions/engagement and Search Console clicks/impressions/CTR/position when available. KPI: source-backed channel comparison.',
    'Day 7: compare Veltora outbound clicks and provider-confirmed approved conversions separately. KPI: measured trend, not assumed revenue.',
    '',
    '9. KPI DEFINITIONS & STOP CONDITIONS',
    'Traffic: GA4 sessions/users and engagement, not affiliate clicks.',
    'Search discovery: Search Console impressions, clicks, CTR and average position for the reported period only.',
    'Affiliate intent: Veltora-tracked outbound clicks.',
    'Revenue: provider-confirmed approved conversions/commissions only.',
    'Stop promotion of a product when its published state, HTTPS affiliate destination or current country evidence is missing. Never bypass Product Quality publication gates.',
    '10. REQUIRED CONNECTIONS / BLOCKERS',
    googleReport.status === 'connected'
      ? 'GA4/Search Console data is available; use only returned rows and their date ranges.'
      : 'GA4/Search Console read-only connection is missing; sessions, impressions, rankings and search queries cannot be measured by this run.',
    'Social publishing requires an official connected account and owner-approved permissions. No credentials or one-time codes should be pasted into tasks.',
    'Advertiser applications, commercial outreach and new network approvals remain owner decisions.',
    'No fake traffic, paid clicks, spam, fabricated backlinks, fake reviews, scraped contacts or deceptive claims.',
    'STATUS: Traffic growth plan prepared. This run did not publish content, send messages, spend money, create products or alter publication status.'
  );
  return lines.join('\n');
}

module.exports = { SPECIALIST_HANDOFFS, buildTrafficGrowthPlan };
