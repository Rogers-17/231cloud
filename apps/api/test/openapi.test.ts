import { readFileSync } from 'node:fs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  currentOpenApiDocument,
  OPENAPI_FILE,
  serializeDocument,
} from '../src/openapi/document.ts';
import { testApp } from './helpers.ts';

describe('OpenAPI document', () => {
  it('is served outside production', async () => {
    const res = await request(testApp({ exposeOpenApi: true }).app).get(
      '/api/v1/openapi.json',
    );
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(res.body.paths['/api/v1/health'].get.responses).toHaveProperty('200');
  });

  it('is not served when disabled (production)', async () => {
    const res = await request(testApp({ exposeOpenApi: false }).app).get(
      '/api/v1/openapi.json',
    );
    expect(res.status).toBe(404);
  });

  it('documents errors with the shared envelope and named schemas', () => {
    const doc = currentOpenApiDocument();
    expect(Object.keys(doc.components?.schemas ?? {})).toEqual(
      expect.arrayContaining(['ErrorEnvelope', 'Health']),
    );
    const health = doc.paths?.['/api/v1/health']?.get;
    expect(health?.responses).not.toHaveProperty('429');
    expect(Object.keys(health?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '500', '503']),
    );
  });

  it('matches the committed docs/api/openapi.json (run `pnpm openapi` if this fails)', () => {
    expect(readFileSync(OPENAPI_FILE, 'utf8').replace(/\r\n/g, '\n')).toBe(
      serializeDocument(currentOpenApiDocument()),
    );
  });
});

describe('cross-origin requests', () => {
  it('sends no CORS headers (same-origin API)', async () => {
    const { app } = testApp();
    const preflight = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
    const get = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example');
    expect(get.headers['access-control-allow-origin']).toBeUndefined();
  });
});
