const jwt = require('jsonwebtoken');

const IS_PROD = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
const ENV_SECRET = (process.env.JWT_SECRET || '').trim();
const JWT_SECRET = ENV_SECRET || (!IS_PROD ? 'fintrack-dev-jwt-secret-key-2026' : '');
const JWT_EXPIRES_IN = '7d';

function getSigningSecret() {
  if (!JWT_SECRET || (IS_PROD && JWT_SECRET.length < 16)) {
    const err = new Error('Server misconfiguration: JWT_SECRET environment variable must be set (min 16 characters).');
    err.status = 500;
    throw err;
  }
  return JWT_SECRET;
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    getSigningSecret(),
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  try {
    const payload = jwt.verify(match[1], getSigningSecret());
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    };
    return next();
  } catch (err) {
    if (err && err.status === 500) {
      return res.status(500).json({ error: err.message });
    }
    return res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
  }
}

module.exports = {
  signToken,
  requireAuth,
};
