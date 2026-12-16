const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX_REQUESTS = 30;
const DEFAULT_MAX_KEYS = 5000;

function createSupportChatRateLimiter({
  windowMs = DEFAULT_WINDOW_MS,
  maxRequests = DEFAULT_MAX_REQUESTS,
  maxKeys = DEFAULT_MAX_KEYS,
  now = () => Date.now()
} = {}) {
  const buckets = new Map();

  function check(key) {
    const identity = String(key || 'unknown').slice(0, 160);
    const currentTime = now();
    let bucket = buckets.get(identity);

    if (!bucket || currentTime - bucket.startedAt >= windowMs) {
      if (!bucket && buckets.size >= maxKeys) {
        for (const [existingKey, existing] of buckets) {
          if (currentTime - existing.startedAt >= windowMs) buckets.delete(existingKey);
        }
      }
      if (!bucket && buckets.size >= maxKeys) {
        return { allowed: false, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)) };
      }
      bucket = { startedAt: currentTime, count: 0 };
      buckets.set(identity, bucket);
    }

    if (bucket.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (currentTime - bucket.startedAt)) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    bucket.count += 1;
    return { allowed: true, remaining: Math.max(0, maxRequests - bucket.count), retryAfterSeconds: 0 };
  }

  return { check };
}

function isSupportChatBodyWithinLimit(body, maxBytes = 12000) {
  return typeof body === 'string' && Buffer.byteLength(body, 'utf8') <= maxBytes;
}

module.exports = {
  createSupportChatRateLimiter,
  isSupportChatBodyWithinLimit,
  DEFAULT_WINDOW_MS,
  DEFAULT_MAX_REQUESTS
};
