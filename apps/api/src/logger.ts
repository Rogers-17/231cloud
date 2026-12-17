import { pino, type DestinationStream, type Logger } from 'pino';

/** Pino JSON logger. Never logs cookies, auth headers, passwords or tokens (docs/CONVENTIONS.md §8). */
export function createLogger(level: string, destination?: DestinationStream): Logger {
  const options = {
    level,
    base: { service: 'api' },
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers["x-csrf-token"]',
        'req.headers["x-winlib-signature"]',
        'res.headers["set-cookie"]',
        '*.password',
        '*.token',
        '*.csrfToken',
        '*.passwordHash',
        '*.apiKey',
      ],
      censor: '[redacted]',
    },
  };
  return destination ? pino(options, destination) : pino(options);
}
