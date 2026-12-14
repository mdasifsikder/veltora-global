'use strict';

const STOCK_STATUS = new Map([
  ['IN_STOCK', 'in_stock'],
  ['OUT_OF_STOCK', 'out_of_stock'],
  ['PREORDER', 'preorder'],
  ['BACKORDER', 'backorder']
]);

function normalizeCjStockStatus(value) {
  const key = String(value || '').trim().replace(/[ -]+/g, '_').toUpperCase();
  return STOCK_STATUS.get(key) || null;
}

function normalizeCjMarketCodes(product) {
  const raw = [];
  const areas = product?.serviceableAreas;
  if (Array.isArray(areas)) raw.push(...areas);
  else if (typeof areas === 'string') raw.push(...areas.split(/[;,|\s]+/));
  if (product?.targetCountry) raw.push(product.targetCountry);
  return [...new Set(raw.map(value => String(value || '').trim().toUpperCase()).filter(value => /^[A-Z]{2}$/.test(value)))];
}

function isCjProductDeleted(product) {
  return product?.isDeleted === true || String(product?.isDeleted || '').trim().toLowerCase() === 'true';
}

module.exports = { normalizeCjStockStatus, normalizeCjMarketCodes, isCjProductDeleted };
