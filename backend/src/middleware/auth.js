const jwt = require('jsonwebtoken');
const config = require('../config/env');

/**
 * Middleware to verify JWT Bearer token.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Middleware to ensure user has operator or admin privileges.
 */
function requireOperator(req, res, next) {
  if (!req.user || !['admin', 'operator'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions for security operations' });
  }
  return next();
}

module.exports = {
  requireAuth,
  requireOperator,
};
