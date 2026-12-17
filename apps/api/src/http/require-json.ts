import type { RequestHandler } from 'express';
import { AppError } from '../errors.ts';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Unsafe requests that carry a body must be JSON. HTML forms on other sites can't send
 * `application/json`, which closes the classic form-post CSRF before the CSRF token (1.5).
 */
export const requireJson: RequestHandler = (req, _res, next) => {
  const hasBody =
    req.headers['transfer-encoding'] !== undefined ||
    (req.headers['content-length'] !== undefined &&
      req.headers['content-length'] !== '0');
  if (UNSAFE_METHODS.has(req.method) && hasBody && !req.is('application/json')) {
    next(
      new AppError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Send the request body as JSON (Content-Type: application/json).',
      ),
    );
    return;
  }
  next();
};
