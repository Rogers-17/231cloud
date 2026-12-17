import type { Router } from 'express';
import type { OpenApiDocument } from '../openapi/registry.ts';

/** `GET /openapi.json`: the API description. Only mounted outside production. */
export function mountOpenApiRoute(router: Router, document: () => OpenApiDocument): void {
  router.get('/openapi.json', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(document());
  });
}
