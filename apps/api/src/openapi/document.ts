import { fileURLToPath } from 'node:url';
import { createDb, createPool } from '@231cloud/db/client';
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
    // Never connects: routes are only registered, not called.
    db: createDb(createPool('postgres://openapi@127.0.0.1:1/openapi')),
    jobs: { send: async () => null },
    sessionSecret: 'openapi-document-generation-only-0000',
    appUrl: 'http://localhost:3000',
  }).openApiDocument();
}

export function serializeDocument(document: OpenApiDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
