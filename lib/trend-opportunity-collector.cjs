'use strict';

const { evaluateTrendOpportunity } = require('./trend-opportunity-policy.cjs');

const DEFAULT_GEOGRAPHIES = ['US', 'GB', 'DE', 'FR', 'JP', 'IN', 'BD', 'AE', 'SG', 'CA', 'AU'];
const FEED_ORIGIN = 'https://trends.google.com';

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .trim();
}

function readTag(block, tag) {
  const safe = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = String(block || '').match(new RegExp('<(?:[\\w.-]+:)?' + safe + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?' + safe + '>', 'i'));
  return match ? decodeXml(match[1].replace(/<[^>]+>/g, ' ')) : '';
}

function parseGoogleTrendsRss(xml, geography, observedNow = Date.now()) {
  const geo = String(geography || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(geo)) throw new Error('A two-letter country code is required.');
  const sourceUrl = FEED_ORIGIN + '/trending/rss?geo=' + geo;
  const blocks = String(xml || '').match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  const trends = [];
  for (const block of blocks) {
    const title = readTag(block, 'title');
    const published = readTag(block, 'pubDate');
    const observedAt = Date.parse(published);
    if (title.length < 3 || !Number.isFinite(observedAt) || observedAt > observedNow || observedAt < observedNow - 180 * 86400000) continue;
    const sources = [{ url: sourceUrl, title: 'Google Trends Trending Now — ' + title, published_at: new Date(observedAt).toISOString(), approx_traffic_bucket: readTag(block, 'approx_traffic') }];
    const newsBlocks = block.match(/<ht:news_item(?:\s[^>]*)?>[\s\S]*?<\/ht:news_item>/gi) || [];
    for (const news of newsBlocks) {
      const url = readTag(news, 'news_item_url');
      const newsTitle = readTag(news, 'news_item_title');
      if (url.startsWith('https://') && newsTitle.length >= 8) {
        sources.push({ url, title: newsTitle, published_at: new Date(observedAt).toISOString() });
      }
    }
    trends.push({
      title,
      geography: geo,
      signal_type: 'rising_search_interest',
      observed_at: new Date(observedAt).toISOString(),
      sources
    });
  }
  return trends;
}

function buildTrendKey(trend) {
  const normalized = String(trend?.title || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
  const day = String(trend?.observed_at || '').slice(0, 10);
  return ['google-trends', String(trend?.geography || '').toUpperCase(), normalized, day].join(':');
}

async function collectGoogleTrendsRss(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const geographies = [...new Set((options.geographies || DEFAULT_GEOGRAPHIES).map(x => String(x).toUpperCase()))]
    .filter(x => /^[A-Z]{2}$/.test(x)).slice(0, 12);
  const trends = [];
  const errors = [];
  if (typeof fetchImpl !== 'function') return { trends, errors: ['Fetch is unavailable.'], geographies_checked: 0 };
  for (const geo of geographies) {
    const url = FEED_ORIGIN + '/trending/rss?geo=' + geo;
    try {
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { accept: 'application/rss+xml, application/xml, text/xml', 'user-agent': 'VeltoraGlobalTrendResearch/1.0' },
        signal: AbortSignal.timeout(12000),
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const xml = await response.text();
      const parsed = parseGoogleTrendsRss(xml, geo, now);
      trends.push(...parsed);
    } catch (error) {
      errors.push(geo + ': ' + String(error?.message || 'Feed unavailable').slice(0, 160));
    }
  }
  const unique = new Map();
  for (const trend of trends) unique.set(buildTrendKey(trend), trend);
  return { trends: [...unique.values()], errors, geographies_checked: geographies.length };
}

function normalizeWords(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function productModelPhrase(title) {
  const first = String(title || '').split(/[|—–]/)[0].trim();
  const words = normalizeWords(first);
  if (!words.length) return '';
  return words.length > 1 && words[0].length < 6 ? words.slice(0, 2).join(' ') : words[0];
}

function normalizeNetworkKey(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/affiliate$/, '');
}

function matchTrendToJoinedProduct(trend, products, partners, accounts) {
  const trendWords = normalizeWords(trend?.title);
  const rows = Array.isArray(products) ? products : [];
  const partnerRows = Array.isArray(partners) ? partners : [];
  const accountRows = Array.isArray(accounts) ? accounts : [];
  for (const product of rows) {
    const phrase = productModelPhrase(product.title);
    if (!phrase) continue;
    const phraseWords = phrase.split(' ');
    const matched = phraseWords.every((word, index) => trendWords.includes(word) && (index === 0 || trendWords.indexOf(word) === trendWords.indexOf(phraseWords[index - 1]) + 1));
    if (!matched) continue;
    const account = accountRows.find(row =>
      normalizeNetworkKey(row.network_key) === normalizeNetworkKey(product.affiliate_network)
      && row.status === 'approved' && row.enabled === true
    );
    const partner = partnerRows.find(row =>
      row.name === product.partner_name && row.active === true && row.program_status === 'approved'
      && account && row.network_account_id === account.id
    );
    const evaluation = evaluateTrendOpportunity({
      sources: trend.sources,
      signal_type: trend.signal_type,
      geography: trend.geography,
      network_product_id: product.network_product_id,
      network_advertiser_id: product.network_advertiser_id,
      network_catalog_id: product.network_catalog_id,
      advertiser_joined: Boolean(partner),
      advertiser_active: Boolean(partner && account?.enabled),
      affiliate_url: product.affiliate_url,
      product_title: product.title,
      category: product.category
    });
    return {
      product,
      account: account || null,
      partner: partner || null,
      evaluation
    };
  }
  return null;
}

module.exports = {
  DEFAULT_GEOGRAPHIES,
  parseGoogleTrendsRss,
  buildTrendKey,
  collectGoogleTrendsRss,
  productModelPhrase,
  normalizeNetworkKey,
  matchTrendToJoinedProduct
};
