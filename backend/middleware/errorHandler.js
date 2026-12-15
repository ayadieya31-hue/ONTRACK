/** 404 for unknown API routes (the SPA fallback handles every other GET). */
export function apiNotFound(req, res) {
  res.status(404).json({ error: `No API endpoint matches ${req.method} ${req.originalUrl}.`, code: 'NOT_FOUND' });
}

/** Last-resort error handler: logs the error and never leaks internals to the client. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request body is not valid JSON.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
  console.error('Unhandled server error:', err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: status < 500 && err.message ? err.message : 'An unexpected error occurred. Please try again.'
  });
}
