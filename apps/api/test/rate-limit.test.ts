import { createPool } from '@231cloud/db/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  memoryLimiterFactory,
  postgresLimiterFactory,
} from '../src/rate-limit/limiter.ts';
import { testApp } from './helpers.ts';

const pool = createPool(inject('databaseUrl'));
const ipLimit = { points: 3, durationSeconds: 60 };

beforeEach(async () => {
  await pool.query('delete from rate_limits');
});

afterAll(async () => {
  await pool.end();
});

describe('API-wide per-IP rate limit', () => {
  it('answers 429 RATE_LIMITED with Retry-After after the limit', async () => {
    const { app } = testApp({ ipLimit });
    for (let i = 0; i < 3; i++) {
      const res = await request(app).get('/api/v1/nope');
      expect(res.status).toBe(404);
      expect(res.headers['ratelimit-limit']).toBe('3');
      expect(res.headers['ratelimit-remaining']).toBe(String(2 - i));
    }
    const limited = await request(app).get('/api/v1/nope');
    expect(limited.status).toBe(429);
    expect(limited.body.error).toMatchObject({ code: 'RATE_LIMITED' });
    expect(limited.body.error.message).toMatch(
      /^Too many requests\. Try again in \d+ seconds?\.$/,
    );
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect(limited.headers['ratelimit-remaining']).toBe('0');
  });

  it('never limits the health check', async () => {
    const { app } = testApp({ ipLimit });
    for (let i = 0; i < 6; i++) {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.headers['ratelimit-limit']).toBeUndefined();
    }
  });

  it('ignores X-Forwarded-For when no proxy is trusted', async () => {
    const { app } = testApp({ ipLimit });
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await request(app)
        .get('/api/v1/nope')
        .set('X-Forwarded-For', `198.51.100.${i}`);
      codes.push(res.status);
    }
    expect(codes).toEqual([404, 404, 404, 429]);
  });

  it('counts each client separately behind a trusted proxy', async () => {
    const { app } = testApp({ ipLimit, trustProxyHops: 1 });
    for (let i = 0; i < 3; i++) {
      await request(app).get('/api/v1/nope').set('X-Forwarded-For', '198.51.100.1');
    }
    const first = await request(app)
      .get('/api/v1/nope')
      .set('X-Forwarded-For', '198.51.100.1');
    const second = await request(app)
      .get('/api/v1/nope')
      .set('X-Forwarded-For', '198.51.100.2');
    expect(first.status).toBe(429);
    expect(second.status).toBe(404);
  });
});

describe('PostgreSQL-backed counters', () => {
  it('shares counters between API instances through the rate_limits table', async () => {
    const one = testApp({ ipLimit, limiterFactory: postgresLimiterFactory(pool) }).app;
    const two = testApp({ ipLimit, limiterFactory: postgresLimiterFactory(pool) }).app;
    await request(one).get('/api/v1/nope');
    await request(two).get('/api/v1/nope');
    await request(one).get('/api/v1/nope');
    const res = await request(two).get('/api/v1/nope');
    expect(res.status).toBe(429);
    const rows = await pool.query<{ key: string; points: number }>(
      'select key, points from rate_limits',
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]?.key).toMatch(/^api-ip:/);
  });

  it('falls back to in-memory limits when the database is unreachable', async () => {
    const dead = createPool('postgres://nobody:nothing@127.0.0.1:1/none');
    try {
      const { app } = testApp({ ipLimit, limiterFactory: postgresLimiterFactory(dead) });
      const codes: number[] = [];
      for (let i = 0; i < 4; i++)
        codes.push((await request(app).get('/api/v1/nope')).status);
      expect(codes).toEqual([404, 404, 404, 429]);
    } finally {
      await dead.end();
    }
  });

  it('memory factory keeps separate limits per limiter name', async () => {
    const limiter = memoryLimiterFactory({ name: 'a', points: 1, durationSeconds: 60 });
    const other = memoryLimiterFactory({ name: 'b', points: 1, durationSeconds: 60 });
    await limiter.consume('k');
    await expect(other.consume('k')).resolves.toBeDefined();
    await expect(limiter.consume('k')).rejects.toBeDefined();
  });
});
