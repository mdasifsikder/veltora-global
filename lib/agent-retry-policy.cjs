'use strict';

const DEFAULT_MAX_ATTEMPTS = 3;
const MAX_ATTEMPTS = 5;
const BASE_RETRY_DELAY_MS = 5 * 60 * 1000;
const MAX_RETRY_DELAY_MS = 30 * 60 * 1000;

function normalizeMaxAttempts(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_MAX_ATTEMPTS;
  return Math.min(MAX_ATTEMPTS, Math.max(1, Math.floor(parsed)));
}

function canRetryTask(attemptCount, maxAttempts = DEFAULT_MAX_ATTEMPTS) {
  const attempts = Math.max(0, Math.floor(Number(attemptCount) || 0));
  return attempts < normalizeMaxAttempts(maxAttempts);
}

function retryDelayMs(attemptCount) {
  const attempts = Math.max(1, Math.floor(Number(attemptCount) || 1));
  return Math.min(MAX_RETRY_DELAY_MS, BASE_RETRY_DELAY_MS * (2 ** (attempts - 1)));
}

function nextRetryAt(attemptCount, now = Date.now()) {
  return new Date(Number(now) + retryDelayMs(attemptCount)).toISOString();
}

function failureDisposition(attemptCount, maxAttempts = DEFAULT_MAX_ATTEMPTS, now = Date.now()) {
  const attempts = Math.max(0, Math.floor(Number(attemptCount) || 0));
  if (!canRetryTask(attempts, maxAttempts)) {
    return { status: 'failed', nextRetryAt: null, exhausted: true };
  }
  return {
    status: 'queued',
    nextRetryAt: nextRetryAt(Math.max(1, attempts), now),
    exhausted: false
  };
}

module.exports = {
  failureDisposition,
  DEFAULT_MAX_ATTEMPTS,
  MAX_ATTEMPTS,
  normalizeMaxAttempts,
  canRetryTask,
  retryDelayMs,
  nextRetryAt
};
