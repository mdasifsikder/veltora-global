function hasCommissionRateValue(value) {
  if (value === null || value === undefined || String(value).trim() === '') return false;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0;
}

function hasKnownCommissionType(value) {
  return !['', 'unknown', 'unverified'].includes(String(value || '').trim().toLowerCase());
}

module.exports = { hasCommissionRateValue, hasKnownCommissionType };
