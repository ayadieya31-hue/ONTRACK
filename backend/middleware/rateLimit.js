/**
 * Fixed-window, in-memory rate limiter.
 * Keyed by signed-in user when available, otherwise by client IP.
 * Good for a single server instance; use a shared store (e.g. Redis) when scaling out.
 */
export function createRateLimiter({ windowMs, max, message, name = 'default' }) {
  const hits = new Map();

  // Drop expired windows so the map does not grow forever.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (now - entry.startedAt >= windowMs) hits.delete(key);
  }, windowMs);
  sweep.unref();

  return function rateLimit(req, res, next) {
    if (process.env.NODE_ENV === 'test') return next();
    const key = `${name}:${req.userId || req.ip || 'unknown'}`;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || now - entry.startedAt >= windowMs) {
      entry = { startedAt: now, count: 0 };
      hits.set(key, entry);
    }
    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.ceil((entry.startedAt + windowMs - now) / 1000);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      return res.status(429).json({ error: message, code: 'RATE_LIMITED' });
    }
    next();
  };
}

/** Sign-in, sign-up and Google sign-in: slows down password guessing. */
export const authLimiter = createRateLimiter({
  name: 'auth',
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.'
});

/** AI generation endpoints: protects the AI provider quota. */
export const aiLimiter = createRateLimiter({
  name: 'ai',
  windowMs: 60 * 1000,
  max: 15,
  message: 'You are sending AI requests too quickly. Please wait a minute and try again.'
});
