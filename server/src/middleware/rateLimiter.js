/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 * Disabled when NODE_ENV === 'test' unless forceInTest is true.
 */
const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 30,
  message = 'Too many requests, please try again later.',
  forceInTest = false,
} = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && !forceInTest) {
      return next();
    }

    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;

    const timestamps = (hits.get(key) || []).filter((t) => t > cutoff);
    if (timestamps.length >= max) {
      return res.status(429).json({ message });
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    return next();
  };
};

module.exports = { createRateLimiter };
