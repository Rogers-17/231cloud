import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorEnvelopeSchema } from '@231cloud/contracts/envelope';
import { listMetaSchema, paginationQuery } from '@231cloud/contracts/pagination';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../src/errors.ts';
import { createApiRouter, type ApiRouter } from '../src/http/define-route.ts';
import { testApp } from './helpers.ts';

const widget = z.object({ id: z.string(), name: z.string() });

function routes(api: ApiRouter): void {
  api.route({
    method: 'post',
    path: '/widgets',
    summary: 'Create a widget (test)',
    request: {
      body: z.strictObject({ name: z.string().min(2), password: z.string().min(12) }),
    },
    response: { schema: widget, statuses: { 201: 'Created' } },
    // Returns a field the schema doesn't list: it must never reach the client.
    handler: async ({ body }) => ({
      data: { id: 'w1', name: body.name, password: body.password } as z.input<
        typeof widget
      >,
    }),
  });
  api.route({
    method: 'get',
    path: '/widgets',
    summary: 'List widgets (test)',
    request: { query: paginationQuery },
    response: { schema: z.array(widget), statuses: { 200: 'OK' } },
    handler: async ({ query }) => {
      const meta = listMetaSchema.parse({
        page: query.page,
        pageSize: query.pageSize,
        total: 0,
      });
      return { data: [], meta };
    },
  });
  api.route({
    method: 'get',
    path: '/widgets/:id',
    summary: 'Get a widget (test)',
    request: { params: z.object({ id: z.uuid() }) },
    response: { schema: widget, statuses: { 200: 'OK' } },
    handler: async () => {
      throw new AppError(404, 'NOT_FOUND', 'Widget not found.');
    },
  });
  api.route({
    method: 'get',
    path: '/broken',
    summary: 'Returns the wrong shape (test)',
    response: { schema: widget, statuses: { 200: 'OK' } },
    handler: async () => ({ data: { id: 42 } as unknown as z.input<typeof widget> }),
  });
}

const { app } = testApp({ registerRoutes: routes });

describe('defineRoute: request validation', () => {
  it('returns 400 VALIDATION_FAILED with field paths and never echoes values', async () => {
    const res = await request(app)
      .post('/api/v1/widgets')
      .send({ name: 'x', password: 'hunter2' });
    expect(res.status).toBe(400);
    const body = errorEnvelopeSchema.parse(res.body);
    expect(body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
      message: 'Check the highlighted fields.',
    });
    expect(body.error.details).toEqual([
      { path: 'body.name', message: expect.any(String) },
      { path: 'body.password', message: expect.any(String) },
    ]);
    expect(res.text).not.toContain('hunter2');
  });

  it('rejects unknown body fields (strict objects)', async () => {
    const res = await request(app)
      .post('/api/v1/widgets')
      .send({ name: 'Mama Musu', password: 'a-long-password', role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(JSON.stringify(res.body.error.details)).toContain('role');
  });

  it('refuses to register a body schema that is not strict', () => {
    const api = createApiRouter(new OpenAPIRegistry(), '/api/v1');
    expect(() =>
      api.route({
        method: 'post',
        path: '/loose',
        summary: 'loose',
        request: { body: z.object({ name: z.string() }) },
        response: { schema: widget, statuses: { 201: 'Created' } },
        handler: async () => ({ data: { id: '1', name: 'x' } }),
      }),
    ).toThrow(/z.strictObject/);
  });

  it('coerces and bounds query parameters', async () => {
    const ok = await request(app).get('/api/v1/widgets?page=2&pageSize=50');
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ data: [], meta: { page: 2, pageSize: 50, total: 0 } });

    const defaults = await request(app).get('/api/v1/widgets');
    expect(defaults.body.meta).toEqual({ page: 1, pageSize: 20, total: 0 });

    const tooBig = await request(app).get('/api/v1/widgets?pageSize=500');
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.error.details).toEqual([
      { path: 'query.pageSize', message: expect.any(String) },
    ]);
  });

  it('validates path parameters', async () => {
    const res = await request(app).get('/api/v1/widgets/not-a-uuid');
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('params.id');
  });
});

describe('defineRoute: responses', () => {
  it('wraps data in the envelope, uses the first status and strips unlisted fields', async () => {
    const res = await request(app)
      .post('/api/v1/widgets')
      .send({ name: 'Mama Musu', password: 'a-long-password' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ data: { id: 'w1', name: 'Mama Musu' } });
    expect(res.text).not.toContain('a-long-password');
  });

  it('turns an AppError from the handler into the error envelope', async () => {
    const res = await request(app).get(
      '/api/v1/widgets/0190f0f0-0000-7000-8000-000000000000',
    );
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Widget not found.',
    });
  });

  it('answers 500 INTERNAL without details when a response breaks its schema', async () => {
    const res = await request(app).get('/api/v1/broken');
    expect(res.status).toBe(500);
    expect(res.body.error).toEqual({
      code: 'INTERNAL',
      message: 'Something went wrong',
      requestId: expect.any(String),
    });
  });
});
