'use strict';

function cleanCategorySegment(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 100);
}

function splitProviderCategorySegments(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .split(/\s*>\s*|\s{2,}/)
    .map(cleanCategorySegment)
    .filter(Boolean);
}

function buildProviderCategoryPath(parent, child) {
  const segments = [...splitProviderCategorySegments(parent), ...splitProviderCategorySegments(child)];
  const unique = segments.filter((segment, index) =>
    segments.findIndex(candidate => candidate.toLocaleLowerCase() === segment.toLocaleLowerCase()) === index
  );
  const meaningful = unique.filter(segment => !/^other$/i.test(segment));
  return meaningful.join(' > ') || 'Other';
}

function nextCatalogOffset({ startOffset = 1, pagesFetched = 0, recordsFetched = null, pageSize = 100, totalCount = 0, truncated = false } = {}) {
  const start = Math.max(1, Math.floor(Number(startOffset) || 1));
  const pages = Math.max(0, Math.floor(Number(pagesFetched) || 0));
  const size = Math.max(1, Math.floor(Number(pageSize) || 100));
  const total = Math.max(0, Math.floor(Number(totalCount) || 0));
  if (!truncated || pages === 0) return 1;
  const fetched = recordsFetched == null
    ? pages * size
    : Math.max(0, Math.floor(Number(recordsFetched) || 0));
  const next = start + fetched;
  return total > 0 && next > total ? 1 : next;
}

module.exports = { buildProviderCategoryPath, nextCatalogOffset };
