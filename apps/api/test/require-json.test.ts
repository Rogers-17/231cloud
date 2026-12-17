import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { ApiRouter } from '../src/http/define-route.ts';
import { testApp } from './helpers.ts';

function routes(api: ApiRouter): void {
  api.route({
    method: 'post',
    path: '/echo',
    summary: 'Echo (test)',
    request: { body: z.strictObject({ text: z.string() }) },
    response: { schema: z.object({ text: z.string() }), statuses: { 200: 'OK' } },
    handler: async ({ body }) => ({ data: body }),
  });
  api.route({
    method: 'delete',
    path: '/echo',
    summary: 'Delete without a body (test)',
    response: { schema: z.object({ deleted: z.boolean() }), statuses: { 200: 'OK' } },
    handler: async () => ({ data: { deleted: true } }),
  });
}

const { app } = testApp({ registerRoutes: routes });

describe('JSON-only request bodies', () => {
  it.each([
    ['text/plain', 'text=hi'],
    ['application/x-www-form-urlencoded', 'text=hi'],
    [
      'multipart/form-data; boundary=x',
      '--x\r\nContent-Disposition: form-data; name="text"\r\n\r\nhi\r\n--x--',
    ],
  ])('answers 415 for %s', async (type, payload) => {
    const res = await request(app)
      .post('/api/v1/echo')
      .set('Content-Type', type)
      .send(payload);
    expect(res.status).toBe(415);
    expect(res.body.error).toMatchObject({
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Send the request body as JSON (Content-Type: application/json).',
    });
  });

  it('answers 415 for a body with no Content-Type', async () => {
    const res = await request(app)
      .post('/api/v1/echo')
      .set('Content-Length', '7')
      .send(Buffer.from('text=hi'))
      .unset('Content-Type');
    expect(res.status).toBe(415);
  });

  it('accepts application/json with a charset', async () => {
    const res = await request(app)
      .post('/api/v1/echo')
      .set('Content-Type', 'application/json; charset=utf-8')
      .send(JSON.stringify({ text: 'hi' }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { text: 'hi' } });
  });

  it('lets unsafe requests without a body through', async () => {
    const res = await request(app).delete('/api/v1/echo');
    expect(res.status).toBe(200);
  });
});
