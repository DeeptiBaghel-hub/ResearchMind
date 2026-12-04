import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'rm_token';
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const cookieOptions = () => {
  const sameSite = process.env.COOKIE_SAMESITE || 'lax';
  return {
    httpOnly: true, // not readable from JavaScript, so XSS can't steal it
    sameSite,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
};

export function issueToken(res, user) {
  const token = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: EXPIRES_IN });
  res.cookie(COOKIE_NAME, token, cookieOptions());
}

export function clearToken(res) {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
}

/** Rejects the request unless a valid JWT cookie is present; sets req.userId. */
export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Please sign in.' });
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).sub;
    next();
  } catch {
    clearToken(res);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

