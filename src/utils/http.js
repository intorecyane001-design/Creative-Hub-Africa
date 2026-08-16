// Small HTTP helpers shared across controllers.

// Wraps an async route handler so rejected promises reach the error
// middleware instead of crashing the process.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Success response: { data: ... }
const ok = (res, data = null, status = 200) => res.status(status).json({ data });

// Error response: { error: { message, code } }
function fail(res, status, message, code = 'ERROR') {
  res.status(status).json({ error: { message, code } });
}

// Error class carrying an HTTP status code.
class HttpError extends Error {
  constructor(status, message, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

module.exports = { asyncHandler, ok, fail, HttpError };
