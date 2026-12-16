const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createSupportChatRateLimiter,
  isSupportChatBodyWithinLimit
} = require('../lib/support-chat-guard.cjs');

test('support chat rate limiter allows the configured request count and then blocks', () => {
  let now = 1000;
  const limiter = createSupportChatRateLimiter({ windowMs: 60000, maxRequests: 2, now: () => now });
  assert.equal(limiter.check('visitor-a').allowed, true);
  assert.equal(limiter.check('visitor-a').allowed, true);
  const blocked = limiter.check('visitor-a');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 60);
  now += 60001;
  assert.equal(limiter.check('visitor-a').allowed, true);
});

test('support chat rate limits are isolated by visitor key', () => {
  const limiter = createSupportChatRateLimiter({ maxRequests: 1 });
  assert.equal(limiter.check('visitor-a').allowed, true);
  assert.equal(limiter.check('visitor-b').allowed, true);
  assert.equal(limiter.check('visitor-a').allowed, false);
});

test('support chat limiter bounds stored visitor keys', () => {
  const limiter = createSupportChatRateLimiter({ maxRequests: 1, maxKeys: 1 });
  assert.equal(limiter.check('visitor-a').allowed, true);
  assert.equal(limiter.check('visitor-b').allowed, false);
});

test('support chat request body limit counts UTF-8 bytes', () => {
  assert.equal(isSupportChatBodyWithinLimit('hello', 5), true);
  assert.equal(isSupportChatBodyWithinLimit('hello!', 5), false);
  assert.equal(isSupportChatBodyWithinLimit('বাংলা', 5), false);
  assert.equal(isSupportChatBodyWithinLimit({}, 5), false);
});
