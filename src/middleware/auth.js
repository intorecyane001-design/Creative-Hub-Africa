const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../lib/prisma');
const { HttpError } = require('../utils/http');

// Verifies the Bearer token and loads the user from the database.
// Attaches the full user record to req.user on success.
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new HttpError(401, 'Authentication required. Provide a Bearer token.', 'UNAUTHENTICATED');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new HttpError(401, 'Invalid or expired token.', 'INVALID_TOKEN');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      throw new HttpError(401, 'User no longer exists.', 'INVALID_TOKEN');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

// Optional authentication: populates req.user when a valid Bearer token is
// present, but never rejects anonymous requests. Used on public routes that
// behave differently for owners/admins (e.g. product detail for drafts).
async function optionalAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme === 'Bearer' && token) {
      const payload = jwt.verify(token, env.jwtSecret);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (user) req.user = user;
    }
    next();
  } catch {
    next(); // invalid token on an optional route — treat as anonymous
  }
}

// Role-based access control. Usage:
//   requireRole('admin')
//   requireRole('admin', 'seller')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new HttpError(403, `Forbidden: this action requires role ${roles.join(' or ')}.`, 'FORBIDDEN')
      );
    }
    next();
  };
}

module.exports = { authenticate, optionalAuth, requireRole };
