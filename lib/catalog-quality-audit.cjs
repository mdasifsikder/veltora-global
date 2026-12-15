'use strict';

const safeUrl = require('./safe-public-url.cjs');
const { isAcceptableHttpsUrl } = safeUrl;

function parseTime(value) {
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(time) ? time : null;
}

function auditCatalogQuality(products, marketRows, now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const marketsByProduct = new Map();
  for (const row of marketRows || []) {
    const list = marketsByProduct.get(row.product_id) || [];
    list.push(row);
    marketsByProduct.set(row.product_id, list);
  }
  const report = {
    total: (products || []).length,
    linkVerified: 0,
    linkBlocked: 0,
    marketVerified: 0,
    marketBlocked: 0,
    stockFresh: 0,
    stockUnverified: 0,
    publishReady: 0,
    blocked: 0,
    issues: []
  };
  for (const product of products || []) {
    const title = String(product.title || product.id || 'Untitled product').slice(0, 140);
    const trackingValid = isAcceptableHttpsUrl(product.affiliate_url);
    const merchantValid = isAcceptableHttpsUrl(product.merchant_url);
    const linkTime = parseTime(product.link_verified_at);
    const linkOk = trackingValid && merchantValid
      && product.affiliate_url !== product.merchant_url
      && linkTime !== null && linkTime <= nowMs && linkTime >= nowMs - 30 * 24 * 60 * 60 * 1000;
    if (linkOk) report.linkVerified++;
    else {
      report.linkBlocked++;
      const code = !trackingValid ? 'tracking_url_missing_or_invalid'
        : !merchantValid ? 'merchant_destination_missing_or_invalid'
        : product.affiliate_url === product.merchant_url ? 'tracking_and_merchant_url_same'
        : 'provider_tracking_evidence_missing_or_stale';
      report.issues.push({ code, title, detail: 'Affiliate tracking URL must be HTTPS, distinct from the merchant destination, and freshly issued/confirmed by its provider.' });
    }
    const rows = marketsByProduct.get(product.id) || [];
    const eligible = rows.filter(row => {
      const verified = parseTime(row.verified_at);
      const expiry = parseTime(row.expires_at);
      return /^[A-Z]{2}$/.test(String(row.country_code || ''))
        && row.availability_status === 'available'
        && ['network_api', 'merchant_api', 'merchant_page', 'merchant_terms', 'owner_verified'].includes(row.evidence_type)
        && verified !== null && verified <= nowMs && verified >= nowMs - 30 * 24 * 60 * 60 * 1000
        && (expiry === null || expiry > nowMs);
    });
    if (eligible.length) report.marketVerified++;
    else {
      report.marketBlocked++;
      report.issues.push({ code: 'country_availability_unverified', title, detail: 'No current evidence confirms delivery/availability in any specific two-letter country market.' });
    }
    const freshStock = eligible.filter(row => {
      if (row.stock_status === 'out_of_stock') return false;
      if (!row.stock_checked_at || !row.stock_expires_at) return false;
      const checked = parseTime(row.stock_checked_at), expiry = parseTime(row.stock_expires_at);
      return checked !== null && checked <= nowMs && expiry !== null && expiry > nowMs;
    });
    if (freshStock.length) report.stockFresh++;
    else {
      report.stockUnverified++;
      report.issues.push({ code: 'stock_unverified_or_stale', title, detail: 'No eligible country row has a current provider-confirmed stock observation; do not claim stock is available.' });
    }
    const ready = linkOk && eligible.length > 0 && freshStock.length > 0;
    if (ready) report.publishReady++;
    else report.blocked++;
  }
  return report;
}

module.exports = { auditCatalogQuality };
