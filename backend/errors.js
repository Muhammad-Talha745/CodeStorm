/** Throw this from any route to send { error: { code, message } } with that status. */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const BODY_ERRORS = {
  'entity.parse.failed': [400, 'BAD_INPUT', 'The request is not valid JSON.'],
  'charset.unsupported': [415, 'BAD_TYPE', 'Please send JSON as UTF-8.'],
  'encoding.unsupported': [415, 'BAD_TYPE', 'This compression is not supported.'],
  'entity.too.large': [413, 'TOO_LARGE', 'The request is too large.'],
};

// Express only treats a function with four arguments as an error handler.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const [status, code, message] =
    err instanceof ApiError
      ? [err.status, err.code, err.message]
      : BODY_ERRORS[err.type] ?? [500, 'SERVER_ERROR', 'Something went wrong. Please try again.'];
  if (status >= 500 && !(err instanceof ApiError)) console.error(err);
  res.status(status).json({ error: { code, message } });
}
