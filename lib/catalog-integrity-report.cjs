'use strict';

function normalizeTitle(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getPlatformVariant(merchantUrl) {
  try {
    const path = new URL(String(merchantUrl || '')).pathname.toLowerCase();
    if (/(^|\/)mac(\/|$)/.test(path)) return 'Mac';
    if (/(^|\/)windows(\/|$)/.test(path)) return 'Windows';
    return null;
  } catch {
    return null;
  }
}

function classifyDuplicateTitleGroups(products = []) {
  const groups = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const title = normalizeTitle(product?.title);
    if (!title) continue;
    const group = groups.get(title) || [];
    group.push(product);
    groups.set(title, group);
  }
  return [...groups.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([title, group]) => {
      const platforms = group.map(item => getPlatformVariant(item.merchant_url));
      const productIds = group.map(item => String(item.network_product_id || item.id || ''));
      const distinctPlatformVariants = platforms.every(Boolean)
        && new Set(platforms).size === platforms.length
        && new Set(productIds).size === productIds.length;
      return {
        title,
        count: group.length,
        classification: distinctPlatformVariants ? 'distinct_platform_variants' : 'possible_duplicate',
        platforms: platforms.filter(Boolean),
        product_ids: productIds
      };
    })
    .slice(0, 20);
}

module.exports = { normalizeTitle, getPlatformVariant, classifyDuplicateTitleGroups };
