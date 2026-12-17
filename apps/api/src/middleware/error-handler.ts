import type { ErrorEnvelope } from '@231cloud/contracts/envelope';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { AppError } from '../errors.ts';

export function requestIdOf(res: Response): string {
  return typeof res.locals.requestId === 'string' ? res.locals.requestId : 'unknown';
}

function send(res: Response, error: AppError): void {
  const body: ErrorEnvelope = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
      requestId: requestIdOf(res),
    },
  };
  for (const [name, value] of Object.entries(error.headers)) res.setHeader(name, value);
  res.status(error.status).json(body);
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
};

/** Maps body-parser errors to 400/413 and anything unexpected to a 500 with no details. */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof AppError) {
    send(res, err);
    return;
  }
  const type = (err as { type?: unknown }).type;
  if (type === 'entity.parse.failed') {
    send(res, new AppError(400, 'BAD_REQUEST', 'The request body is not valid JSON.'));
    return;
  }
  if (type === 'entity.too.large') {
    send(res, new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.'));
    return;
  }
  req.log.error({ err }, 'unhandled error');
  send(res, new AppError(500, 'INTERNAL', 'Something went wrong'));
};
