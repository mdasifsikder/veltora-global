'use strict';

const { isCurrentAvailableMarket } = require('./market-availability.cjs');

function buildProductSitemapEntries({ products = [], markets = [], baseUrl, now = Date.now() }) {
  const byId = new Map((products || []).map(product => [String(product.id), product]));
  const seen = new Set();
  const entries = [];

  for (const market of markets || []) {
    const product = byId.get(String(market.product_id));
    if (!product || product.is_published !== true || !product.link_verified_at) continue;
    if (!/^https:\/\//i.test(String(product.affiliate_url || ''))) continue;
    if (!isCurrentAvailableMarket(market, now)) continue;

    const country = String(market.country_code || '').toUpperCase();
    const key = String(product.id) + ':' + country;
    if (seen.has(key)) continue;
    seen.add(key);

    const url = new URL('/product/' + encodeURIComponent(product.id), baseUrl);
    url.searchParams.set('market', country);
    const modified = product.created_at && Number.isFinite(Date.parse(product.created_at))
      ? new Date(product.created_at)
      : new Date(now);

    entries.push({
      url: url.toString(),
      lastModified: modified,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  return entries;
}

module.exports = { buildProductSitemapEntries };
