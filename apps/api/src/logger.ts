import { pino, type Logger } from 'pino';

/** Pino JSON logger. Never logs cookies, auth headers, passwords or tokens (AGENTS.md §6). */
export function createLogger(level: string): Logger {
  return pino({
    level,
    base: { service: 'api' },
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers["x-winlib-signature"]',
        'res.headers["set-cookie"]',
        '*.password',
        '*.token',
        '*.apiKey',
      ],
      censor: '[redacted]',
    },
  });
}
