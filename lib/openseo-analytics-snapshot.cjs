'use strict';

function normalizeSiteUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:') return '';
    return url.origin.toLowerCase();
  } catch {
    return '';
  }
}

function normalizePropertyId(value) {
  return String(value || '').trim().replace(/^properties\//i, '');
}

function normalizeOpenSeoAnalyticsSnapshot(snapshot, options = {}) {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const syncSucceeded = snapshot.sync?.status === 'success' || snapshot.status === 'connected_snapshot';
  if (!syncSucceeded) return null;

  const nowMs = options.now instanceof Date ? options.now.getTime() : Number(options.now ?? Date.now());
  const generatedMs = Date.parse(snapshot.generatedAt || '');
  const maxAgeMs = Math.max(1, Number(options.maxAgeMs || 48 * 60 * 60 * 1000));
  if (!Number.isFinite(generatedMs) || generatedMs > nowMs || nowMs - generatedMs > maxAgeMs) return null;

  const expectedSite = normalizeSiteUrl(options.siteUrl || 'https://veltora-global.vercel.app');
  const snapshotSite = normalizeSiteUrl(snapshot.siteUrl || snapshot.searchConsole?.property);
  if (!expectedSite || !snapshotSite || expectedSite !== snapshotSite) return null;

  const configuredProperty = normalizePropertyId(options.ga4PropertyId);
  const snapshotProperty = normalizePropertyId(snapshot.ga4?.propertyId);
  if (configuredProperty && snapshotProperty && configuredProperty !== snapshotProperty) return null;

  const channelRows = snapshot.ga4?.channels || snapshot.ga4?.trafficChannels || [];
  const ga4 = snapshot.ga4 ? {
    propertyId: snapshot.ga4.propertyId || null,
    organicSearch: snapshot.ga4.organicSearch || null,
    rows: channelRows.map(row => ({
      source: 'OpenSEO dated snapshot',
      range: snapshot.dateRanges?.ga4 || null,
      ...row
    }))
  } : null;

  const searchConsole = snapshot.searchConsole ? {
    property: snapshot.searchConsole.property || snapshotSite,
    rows: Array.isArray(snapshot.searchConsole.rows) ? snapshot.searchConsole.rows : [],
    totalClicks: Number(snapshot.searchConsole.totalClicks || 0),
    totalImpressions: Number(snapshot.searchConsole.totalImpressions || 0),
    range: snapshot.dateRanges?.searchConsole || null
  } : null;

  if (!ga4 && !searchConsole) return null;

  return {
    status: 'connected',
    source: 'OpenSEO dated snapshot',
    snapshot: true,
    generatedAt: snapshot.generatedAt,
    range: snapshot.dateRanges || null,
    missing: [],
    errors: [],
    ga4,
    searchConsole
  };
}

module.exports = { normalizeOpenSeoAnalyticsSnapshot, normalizeSiteUrl, normalizePropertyId };
