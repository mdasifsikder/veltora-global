'use strict';

const FINAL_APPLICATION_STATUSES = new Set(['submitted', 'approved', 'rejected', 'owner_approved']);

function buildCjApplicationCandidates(prospects, priorApprovalRequests, isOfficialCjPublisherSignupUrl, limit = 5) {
  if (typeof isOfficialCjPublisherSignupUrl !== 'function') {
    throw new TypeError('isOfficialCjPublisherSignupUrl must be a function');
  }

  const previouslyProposed = new Set();
  for (const request of Array.isArray(priorApprovalRequests) ? priorApprovalRequests : []) {
    const candidates = request?.requested_payload?.candidates;
    if (!Array.isArray(candidates)) continue;
    for (const candidate of candidates) {
      if (candidate?.advertiser_id != null) previouslyProposed.add(String(candidate.advertiser_id));
    }
  }

  return (Array.isArray(prospects) ? prospects : [])
    .filter(item => {
      const advertiserId = String(item?.advertiser_id || '');
      return /^\\d+$/.test(advertiserId)
        && isOfficialCjPublisherSignupUrl(item.program_url, advertiserId)
        && !previouslyProposed.has(advertiserId)
        && !FINAL_APPLICATION_STATUSES.has(String(item.application_status || ''));
    })
    .slice(0, Math.max(0, Math.floor(Number(limit) || 0)))
    .map(item => ({
      advertiser_id: String(item.advertiser_id),
      advertiser_name: String(item.advertiser_name || ''),
      program_url: String(item.program_url),
      category: Array.isArray(item.category) ? item.category : [],
      seven_day_epc: item.seven_day_epc ?? null,
      three_month_epc: item.three_month_epc ?? null,
      priority_score: Number(item.priority_score || 0),
      priority_reason: String(item.priority_reason || '')
    }));
}

module.exports = { buildCjApplicationCandidates };
