'use strict';

const ACCOUNT_STATES = new Set(['not_connected', 'applied', 'approved', 'rejected', 'paused']);
const CREDENTIAL_STATES = new Set(['not_configured', 'connected', 'error']);
const PROGRAM_STATES = new Set(['not_joined', 'pending', 'approved', 'rejected', 'paused']);
const CONVERSION_STATES = new Set(['pending', 'approved', 'rejected']);
const REQUIRED_ADAPTER_METHODS = ['testConnection', 'listPrograms', 'listProducts', 'listConversions'];

function isHttpsUrl(value) {
  try { return new URL(String(value || '')).protocol === 'https:'; } catch { return false; }
}

function assertAdapterContract(adapter) {
  const errors = [];
  if (!adapter || !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(String(adapter.key || ''))) errors.push('A stable lowercase network key is required.');
  if (!String(adapter?.displayName || '').trim()) errors.push('A display name is required.');
  for (const method of REQUIRED_ADAPTER_METHODS) {
    if (typeof adapter?.[method] !== 'function') errors.push('Missing adapter method: ' + method);
  }
  if (typeof adapter?.createTrackingLink !== 'function' && adapter?.capabilities?.productsContainTrackingLinks !== true) {
    errors.push('Provide createTrackingLink() or explicitly declare productsContainTrackingLinks=true.');
  }
  return { valid: errors.length === 0, errors };
}

function validateProgram(program) {
  const errors = [];
  if (!String(program?.externalId || '').trim()) errors.push('Program externalId is required.');
  if (!String(program?.name || '').trim()) errors.push('Program name is required.');
  if (!PROGRAM_STATES.has(program?.status)) errors.push('Program status must be normalized.');
  if (program?.url && !isHttpsUrl(program.url)) errors.push('Program URL must use HTTPS.');
  return { valid: errors.length === 0, errors };
}

function validateProduct(product) {
  const errors = [];
  if (!String(product?.externalId || '').trim()) errors.push('Product externalId is required.');
  if (!String(product?.programExternalId || '').trim()) errors.push('Product must reference a real program externalId.');
  if (!String(product?.title || '').trim()) errors.push('Product title is required.');
  if (!isHttpsUrl(product?.trackingUrl)) errors.push('A provider-generated HTTPS trackingUrl is required.');
  if (product?.imageUrl && !isHttpsUrl(product.imageUrl)) errors.push('Product imageUrl must use HTTPS.');
  if (product?.price != null && (!Number.isFinite(Number(product.price)) || Number(product.price) <= 0)) errors.push('Product price must be positive when supplied.');
  if (product?.commissionRate != null && (!Number.isFinite(Number(product.commissionRate)) || Number(product.commissionRate) < 0 || Number(product.commissionRate) > 100)) errors.push('Commission rate must be a verified percentage from 0 to 100.');
  return { valid: errors.length === 0, errors };
}

function publicationDecision({ accountStatus, credentialsStatus, programStatus, product, performanceEvidence }) {
  const reasons = [];
  if (accountStatus !== 'approved') reasons.push('Publisher account is not approved.');
  if (credentialsStatus !== 'connected') reasons.push('Provider credentials are not verified.');
  if (programStatus !== 'approved') reasons.push('Advertiser program is not approved/joined.');
  const productCheck = validateProduct(product);
  reasons.push(...productCheck.errors);
  if (String(product?.description || '').trim().length < 80) reasons.push('Product description is too short.');
  if (!isHttpsUrl(product?.imageUrl)) reasons.push('A verified HTTPS product image is required.');
  if (!(Number(performanceEvidence?.epc) > 0 || Number(performanceEvidence?.confirmedConversions) > 0)) {
    reasons.push('No positive provider EPC or confirmed conversion evidence is available.');
  }
  return { publish: reasons.length === 0, reasons };
}

function validateConversion(conversion) {
  const errors = [];
  if (!String(conversion?.externalId || '').trim()) errors.push('Conversion externalId is required for idempotency.');
  if (!CONVERSION_STATES.has(conversion?.status)) errors.push('Conversion status must be normalized.');
  if (!Number.isFinite(Number(conversion?.commissionAmount))) errors.push('Commission amount must be a verified numeric amount.');
  if (Number(conversion.commissionAmount) < 0 && conversion?.correction !== true) errors.push('Negative commission amounts are allowed only for provider-identified correction records.');
  if (!/^[A-Z]{3}$/.test(String(conversion?.currency || ''))) errors.push('ISO 4217 currency code is required.');
  return { valid: errors.length === 0, errors };
}

module.exports = {
  ACCOUNT_STATES, CREDENTIAL_STATES, PROGRAM_STATES, CONVERSION_STATES,
  isHttpsUrl, assertAdapterContract, validateProgram, validateProduct,
  publicationDecision, validateConversion
};
