import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config.js';
import { fail } from '../utils/validate.js';

export const COOKIE = 'vb_session';
const WEEK = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

export function startSession(req, res, user) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: WEEK });
}

export function endSession(req, res) {
  res.clearCookie(COOKIE, cookieOptions(req));
}

export async function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      payload = null;
    }
    if (payload) {
      const user = await User.findById(payload.sub);
      if (user && user.tokenVersion === payload.v) req.user = user;
    }
  }
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) fail(401, 'Log in to continue.');
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) fail(401, 'Log in to continue.');
  if (req.user.role !== 'admin') fail(403, 'This area is for store admins.');
  next();
}
