import { fileURLToPath } from 'node:url';
import { pino } from 'pino';
import pkg from '../../package.json' with { type: 'json' };
import { createApp } from '../app.ts';
import { memoryLimiterFactory } from '../rate-limit/limiter.ts';
import type { OpenApiDocument } from './registry.ts';

/** The committed copy, reviewed in pull requests like any other contract change. */
export const OPENAPI_FILE = fileURLToPath(
  new URL('../../../../docs/api/openapi.json', import.meta.url),
);

/** Builds the document from the real routes, without a database or network. */
export function currentOpenApiDocument(): OpenApiDocument {
  const idle = async () => {};
  return createApp({
    logger: pino({ level: 'silent' }),
    health: { version: pkg.version, checks: { database: idle, jobs: idle } },
    limiterFactory: memoryLimiterFactory,
  }).openApiDocument();
}

export function serializeDocument(document: OpenApiDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
