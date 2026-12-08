'use strict';

function normalizeCjCommission(record, now = new Date().toISOString()) {
  const commissionId = String(record?.commissionId || '');
  if (!/^\d+$/.test(commissionId)) return null;
  const amount = Number(record.pubCommissionAmountUsd);
  if (!Number.isFinite(amount)) return null;

  const validation = String(record.validationStatus || '').toUpperCase();
  const action = String(record.actionStatus || '').toLowerCase();
  const status = validation === 'DECLINED'
    ? 'rejected'
    : validation === 'ACCEPTED' || action === 'locked' || action === 'closed'
      ? 'approved'
      : 'pending';
  const payout_status = validation === 'DECLINED'
    ? 'not_eligible'
    : action === 'closed'
      ? 'prepared_for_payment'
      : action === 'locked'
        ? 'in_payout_cycle'
        : validation === 'ACCEPTED'
          ? 'approved_not_locked'
          : 'not_ready';
  const notes = [
    'Advertiser: ' + String(record.advertiserName || 'CJ advertiser').slice(0, 160),
    'Action: ' + String(record.actionStatus || 'unknown'),
    'Validation: ' + String(record.validationStatus || 'unknown'),
    record.orderId ? 'Order: ' + String(record.orderId).slice(0, 100) : '',
    'Original transaction: ' + (record.original === false ? 'no (correction)' : 'yes/unspecified')
  ].filter(Boolean).join(' | ');

  return {
    network_name: 'CJ Affiliate',
    external_conversion_id: commissionId,
    product_id: null,
    commission_amount: amount,
    currency: 'USD',
    status,
    payout_status,
    occurred_at: record.eventDate || record.postingDate || null,
    approved_at: status === 'approved' ? now : null,
    notes
  };
}

module.exports = { normalizeCjCommission };
