import { createPool } from '@231cloud/db/client';
import { jobsInstalled } from '@231cloud/jobs/boss';
import { healthResponseSchema } from '@231cloud/contracts/health';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { HealthDeps } from '../src/routes/health.ts';

const pool = createPool(inject('databaseUrl'));
const logger = pino({ level: 'silent' });

const realChecks: HealthDeps['checks'] = {
  database: async () => {
    await pool.query('select 1');
  },
  jobs: async () => {
    if (!(await jobsInstalled(pool))) throw new Error('missing');
  },
};

function appWith(checks: HealthDeps['checks'] = realChecks, timeoutMs?: number) {
  return createApp({
    logger,
    health: { version: '0.1.0', checks, ...(timeoutMs ? { timeoutMs } : {}) },
  });
}

afterAll(async () => {
  await pool.end();
});

describe('GET /api/v1/health', () => {
  it('returns 200 when the database and jobs schema answer', async () => {
    const res = await request(appWith()).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(res.body)).toEqual({
      data: { status: 'ok', version: '0.1.0', checks: { database: 'ok', jobs: 'ok' } },
    });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns 503 "degraded" when the database is down', async () => {
    const res = await request(
      appWith({
        ...realChecks,
        database: () => Promise.reject(new Error('ECONNREFUSED')),
      }),
    ).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.data).toMatchObject({
      status: 'degraded',
      checks: { database: 'error', jobs: 'ok' },
    });
  });

  it('treats a hanging check as an error after the timeout', async () => {
    const res = await request(
      appWith({ ...realChecks, jobs: () => new Promise(() => undefined) }, 50),
    ).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.data.checks.jobs).toBe('error');
  });

  it('echoes a safe X-Request-Id and replaces an unsafe one', async () => {
    const safe = await request(appWith())
      .get('/api/v1/health')
      .set('X-Request-Id', 'test-12345678');
    expect(safe.headers['x-request-id']).toBe('test-12345678');
    const unsafe = await request(appWith())
      .get('/api/v1/health')
      .set('X-Request-Id', 'bad id with spaces <script>');
    expect(unsafe.headers['x-request-id']).not.toContain('script');
  });

  it('sets security headers', async () => {
    const res = await request(appWith()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });
});
