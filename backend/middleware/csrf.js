import { randomBytes } from 'crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
// These endpoints bootstrap the session or have no cookie-authenticated state.
const BOOTSTRAP_PATHS = new Set([
  '/auth/signup',
  '/auth/login',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

function cookieOptions() {
  return {
    httpOnly: false, // the client must read it to echo it back
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

export function issueCsrf(req, res, next) {
  if (!req.cookies?.csrf) {
    res.cookie('csrf', randomBytes(24).toString('hex'), cookieOptions());
  }
  next();
}

// Double-submit cookie: state-changing requests must echo the cookie in a header.
export function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method) || BOOTSTRAP_PATHS.has(req.path)) {
    return next();
  }

  const cookie = req.cookies?.csrf;
  const header = req.get('x-csrf-token');
  if (!cookie || !header || header !== cookie) {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }
  next();
}
