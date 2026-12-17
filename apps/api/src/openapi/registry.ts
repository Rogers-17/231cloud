import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';

export type OpenApiDocument = ReturnType<OpenApiGeneratorV31['generateDocument']>;

/** Shared schemas become named components through Zod's `.meta({ id })` in packages/contracts. */
export function createRegistry(): OpenAPIRegistry {
  const registry = new OpenAPIRegistry();
  registry.registerComponent('securitySchemes', 'sessionCookie', {
    type: 'apiKey',
    in: 'cookie',
    name: '__Host-sid',
    description:
      'Set by POST /auth/login. Unsafe methods also need the X-CSRF-Token header.',
  });
  return registry;
}

export function buildDocument(
  registry: OpenAPIRegistry,
  version: string,
): OpenApiDocument {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: '231Cloud API',
      version,
      description:
        'Generated from the Zod schemas in packages/contracts. Same-origin only (no CORS). Errors use the ErrorEnvelope.',
    },
  });
}
