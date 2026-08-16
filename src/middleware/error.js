const { HttpError } = require('../utils/http');

// 404 for unknown routes (mounted last).
function notFound(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
}

// Central error handler — always responds with JSON { error: { message, code } }.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Translate common Prisma errors into useful HTTP responses.
  if (err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: { message: 'A record with that unique value already exists.', code: 'DUPLICATE' },
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        error: { message: 'Record not found.', code: 'NOT_FOUND' },
      });
    }
  }

  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';

  if (status >= 500) {
    console.error(`[error] ${err.stack || err.message}`);
  }

  // HttpError instances carry intentional, client-safe messages (e.g. the
  // 503 "payments not configured" case); unknown 5xx errors stay generic.
  const message = err instanceof HttpError ? err.message : status >= 500 ? 'Internal server error.' : err.message;
  res.status(status).json({ error: { message, code } });
}

module.exports = { notFound, errorHandler };
