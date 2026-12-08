'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCjCommission } = require('../lib/cj-commission-normalizer.cjs');

test('CJ commission normalizer maps a new transaction to pending and not ready', () => {
  const row = normalizeCjCommission({commissionId:'1001',pubCommissionAmountUsd:'3.25',actionStatus:'new',validationStatus:'PENDING'});
  assert.equal(row.status,'pending');
  assert.equal(row.payout_status,'not_ready');
  assert.equal(row.commission_amount,3.25);
});
test('accepted and locked transactions map to distinct payout stages', () => {
  const accepted = normalizeCjCommission({commissionId:'1002',pubCommissionAmountUsd:'4',actionStatus:'new',validationStatus:'ACCEPTED'});
  const locked = normalizeCjCommission({commissionId:'1003',pubCommissionAmountUsd:'5',actionStatus:'locked',validationStatus:'AUTOMATED'});
  assert.equal(accepted.status,'approved');
  assert.equal(accepted.payout_status,'approved_not_locked');
  assert.equal(locked.payout_status,'in_payout_cycle');
});
test('closed transactions are prepared for payment and declined transactions are ineligible', () => {
  const closed = normalizeCjCommission({commissionId:'1004',pubCommissionAmountUsd:'6',actionStatus:'closed',validationStatus:'AUTOMATED'});
  const declined = normalizeCjCommission({commissionId:'1005',pubCommissionAmountUsd:'0',actionStatus:'new',validationStatus:'DECLINED'});
  assert.equal(closed.payout_status,'prepared_for_payment');
  assert.equal(declined.status,'rejected');
  assert.equal(declined.payout_status,'not_eligible');
});
test('CJ correction records preserve negative commission deltas', () => {
  const row = normalizeCjCommission({commissionId:'1006',pubCommissionAmountUsd:'-3.25',actionStatus:'closed',validationStatus:'AUTOMATED',original:false});
  assert.equal(row.commission_amount,-3.25);
  assert.match(row.notes,/correction/);
});
test('invalid CJ commission IDs and amounts are skipped', () => {
  assert.equal(normalizeCjCommission({commissionId:'bad',pubCommissionAmountUsd:'2'}),null);
  assert.equal(normalizeCjCommission({commissionId:'1007',pubCommissionAmountUsd:'not-a-number'}),null);
});
