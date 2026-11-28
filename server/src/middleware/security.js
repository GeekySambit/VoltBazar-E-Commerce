import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

// Rejects state-changing requests that a browser sends from a different website.
export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next();
  try {
    const host = new URL(origin).host;
    if (host === req.get('host') || host === new URL(config.appUrl).host) return next();
  } catch {
    // An unreadable origin is treated as foreign.
  }
  return res.status(403).json({ message: 'Request blocked: it came from another website.' });
}

const limiter = (windowMinutes, limit, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: { message },
  });

export const apiLimiter = limiter(15, 1000, 'Too many requests. Wait a few minutes and try again.');
export const authLimiter = limiter(15, 20, 'Too many attempts. Wait 15 minutes and try again.');
export const orderLimiter = limiter(15, 30, 'Too many order attempts. Wait a few minutes and try again.');
