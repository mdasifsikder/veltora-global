const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyCjPromotionalProperty } = require('../lib/cj-promotional-property.cjs');

function response(payload, ok = true) {
  return { ok, json: async () => payload };
}

test('verifies an active promotional property belongs to the supplied publisher', async () => {
  let request;
  const result = await verifyCjPromotionalProperty({
    publisherId: '12345',
    propertyId: '67890',
    token: 'test-token',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response({ data: { promotionalProperties: { resultList: [
        { id: '67890', publisherId: '12345', name: 'Veltora Website', status: 'ACTIVE', propertyTypeDetails: { websiteUrl: 'https://veltora-global.netlify.app' } }
      ] } } });
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, 'verified');
  assert.equal(result.property.website_url, 'https://veltora-global.netlify.app');
  assert.equal(request.url, 'https://accounts.api.cj.com/graphql');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.Authorization, 'Bearer test-token');
  assert.match(JSON.parse(request.options.body).query, /promotionalProperties\(publisherId: "12345", status: ACTIVE/);
});

test('rejects a PID that is not active for the exact publisher', async () => {
  const result = await verifyCjPromotionalProperty({
    publisherId: '12345',
    propertyId: '67890',
    token: 'test-token',
    fetchImpl: async () => response({ data: { promotionalProperties: { resultList: [
      { id: '67890', publisherId: '99999', name: 'Other site', status: 'ACTIVE' }
    ] } } })
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 'not_active_for_publisher');
  assert.match(result.message, /No products were imported/);
});

test('fails closed when CJ cannot verify the promotional property', async () => {
  const result = await verifyCjPromotionalProperty({
    publisherId: '12345',
    propertyId: '67890',
    token: 'test-token',
    fetchImpl: async () => response({ errors: [{ message: 'Unavailable' }] })
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 'verification_failed');
});

test('rejects malformed publisher credentials without making a network request', async () => {
  let called = false;
  const result = await verifyCjPromotionalProperty({
    publisherId: 'not-a-cid',
    propertyId: '67890',
    token: 'test-token',
    fetchImpl: async () => { called = true; return response({}); }
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 'invalid_credentials');
  assert.equal(called, false);
});

test('redacts bearer tokens echoed by CJ error responses', async () => {
  const result = await verifyCjPromotionalProperty({
    publisherId: '12345',
    propertyId: '67890',
    token: 'test-token',
    fetchImpl: async () => response({ errors: [{ message: 'Invalid authorization token; received Bearer leaked-secret-value' }] })
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 'authentication_failed');
  assert.match(result.message, /Bearer \[redacted\]/);
  assert.doesNotMatch(result.message, /leaked-secret-value/);
});
