import express from 'express';
import { errorEnvelopeSchema } from '@231cloud/contracts/envelope';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { errorHandler } from '../src/middleware/error-handler.ts';

const logger = pino({ level: 'silent' });
const app = createApp({
  logger,
  health: {
    version: '0.1.0',
    checks: { database: async () => {}, jobs: async () => {} },
  },
});

describe('error envelope', () => {
  it('returns 404 NOT_FOUND for an unknown route, with the request id', async () => {
    const res = await request(app)
      .get('/api/v1/nope')
      .set('X-Request-Id', 'req-abcdefgh');
    expect(res.status).toBe(404);
    expect(errorEnvelopeSchema.parse(res.body)).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'No route for GET /api/v1/nope',
        requestId: 'req-abcdefgh',
      },
    });
  });

  it('returns 400 BAD_REQUEST for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/v1/anything')
      .set('Content-Type', 'application/json')
      .send('{"oops":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns 413 PAYLOAD_TOO_LARGE above 1 MB', async () => {
    const res = await request(app)
      .post('/api/v1/anything')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ text: 'x'.repeat(1_100_000) }));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('hides the details of unexpected errors', async () => {
    const broken = express();
    broken.use(pinoHttp({ logger }));
    broken.use((_req, res, next) => {
      res.locals.requestId = 'req-broken01';
      next();
    });
    broken.get('/boom', () => {
      throw new Error('database password is hunter2');
    });
    broken.use(errorHandler);
    const res = await request(broken).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL',
        message: 'Something went wrong',
        requestId: 'req-broken01',
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });
});
