import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { HttpError } from '../utils/http.js';

export function signSession(user) {
  return jwt.sign({ sub: user._id.toString(), email: user.email }, config.auth.jwtSecret, {
    expiresIn: config.auth.jwtExpiresIn,
  });
}

export const sessionCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

/** Accepts the httpOnly session cookie (browser) or an Authorization: Bearer token (scripts). */
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = req.cookies?.[config.auth.cookieName] || (header.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return next(new HttpError(401, 'Please sign in.'));
  try {
    const payload = jwt.verify(token, config.auth.jwtSecret);
    req.user = { id: payload.sub, email: payload.email };
    return next();
  } catch {
    return next(new HttpError(401, 'Your session has expired. Please sign in again.'));
  }
}
