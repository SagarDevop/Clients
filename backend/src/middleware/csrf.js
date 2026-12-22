import crypto from 'crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const CSRF_COOKIE_NAME = 'cp_csrf';

export function generateCsrfToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function setCsrfCookie(res, token = generateCsrfToken()) {
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
}

/**
 * Double-submit cookie CSRF protection for authenticated state-changing requests.
 */
export function verifyCsrf(req, _res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Login creates the session and issues the CSRF cookie.
  if (req.path === '/api/v1/auth/login' || req.path === '/api/v1/auth/logout') {
    return next();
  }

  // Requests authenticated via explicit Bearer header are not vulnerable to CSRF.
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(new ApiError(403, 'Invalid or missing CSRF token'));
  }

  return next();
}
