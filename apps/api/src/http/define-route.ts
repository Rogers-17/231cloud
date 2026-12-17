import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { dataEnvelopeSchema, errorEnvelopeSchema } from '@231cloud/contracts/envelope';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { AppError } from '../errors.ts';
import { issuesToDetails, type RequestPart } from './validation.ts';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Infer<S> = S extends z.ZodType ? z.output<S> : undefined;

export interface RouteResult<T> {
  status?: number;
  data: T;
  meta?: Record<string, unknown>;
}

export interface RouteSpec<
  P extends z.ZodType | undefined,
  Q extends z.ZodType | undefined,
  B extends z.ZodType | undefined,
  D extends z.ZodType,
> {
  method: Method;
  /** Express-style path relative to the API base, e.g. `/projects/:id`. */
  path: string;
  summary: string;
  tags?: string[];
  request?: { params?: P; query?: Q; body?: B };
  response: {
    schema: D;
    /** Every status the handler may return with this data shape; the first is the default. */
    statuses: Record<number, string>;
  };
  /** `false` exempts the route from the API-wide per-IP limit (health only). Literal paths only. */
  rateLimited?: false;
  /** Middleware run before validation, e.g. a stricter rate limit. */
  before?: RequestHandler[];
  handler: (ctx: {
    params: Infer<P>;
    query: Infer<Q>;
    body: Infer<B>;
    req: Request;
    res: Response;
  }) => Promise<RouteResult<z.input<D>>>;
}

/** True for `z.strictObject` (unknown keys rejected). */
function isStrictObject(schema: z.ZodType): boolean {
  if (!(schema instanceof z.ZodObject)) return true;
  const catchall = (schema.def as { catchall?: z.ZodType }).catchall;
  return catchall instanceof z.ZodNever;
}

function toOpenApiPath(path: string): string {
  return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

function validate(
  part: RequestPart,
  schema: z.ZodType | undefined,
  value: unknown,
): unknown {
  if (!schema) return undefined;
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new AppError(
    400,
    'VALIDATION_FAILED',
    'Check the highlighted fields.',
    issuesToDetails(part, result.error),
  );
}

export interface ApiRouter {
  router: Router;
  /** True for paths registered with `rateLimited: false`. */
  isRateLimitExempt: (path: string) => boolean;
  route: <
    P extends z.ZodType | undefined = undefined,
    Q extends z.ZodType | undefined = undefined,
    B extends z.ZodType | undefined = undefined,
    D extends z.ZodType = z.ZodType,
  >(
    spec: RouteSpec<P, Q, B, D>,
  ) => void;
}

/**
 * The only way to add an API route (docs/CONVENTIONS.md §3): validates params, query and
 * body; validates and strips the response (a route can't leak fields its schema doesn't
 * list); wraps it in `{ data, meta? }`; and documents it in the OpenAPI registry.
 */
export function createApiRouter(registry: OpenAPIRegistry, basePath: string): ApiRouter {
  const router = Router();
  const exempt = new Set<string>();

  function route<
    P extends z.ZodType | undefined,
    Q extends z.ZodType | undefined,
    B extends z.ZodType | undefined,
    D extends z.ZodType,
  >(spec: RouteSpec<P, Q, B, D>): void {
    const { params, query, body } = spec.request ?? {};
    if (body && !isStrictObject(body)) {
      throw new Error(
        `${spec.method.toUpperCase()} ${spec.path}: request body must be z.strictObject`,
      );
    }
    if (spec.rateLimited === false) {
      if (spec.path.includes(':')) {
        throw new Error(`${spec.path}: rate-limit exemption needs a literal path`);
      }
      exempt.add(spec.path);
    }
    const statuses = Object.entries(spec.response.statuses);
    const defaultStatus = Number(statuses[0]?.[0] ?? 200);
    const envelope = dataEnvelopeSchema(spec.response.schema);

    registry.registerPath({
      method: spec.method,
      path: `${basePath}${toOpenApiPath(spec.path)}`,
      summary: spec.summary,
      ...(spec.tags ? { tags: spec.tags } : {}),
      request: {
        ...(params ? { params: params as never } : {}),
        ...(query ? { query: query as never } : {}),
        ...(body
          ? {
              body: { content: { 'application/json': { schema: body } }, required: true },
            }
          : {}),
      },
      responses: {
        ...Object.fromEntries(
          statuses.map(([status, description]) => [
            status,
            { description, content: { 'application/json': { schema: envelope } } },
          ]),
        ),
        ...(spec.request
          ? {
              400: {
                description: 'Invalid request',
                content: { 'application/json': { schema: errorEnvelopeSchema } },
              },
            }
          : {}),
        ...(spec.rateLimited === false
          ? {}
          : {
              429: {
                description: 'Too many requests',
                content: { 'application/json': { schema: errorEnvelopeSchema } },
              },
            }),
        500: {
          description: 'Unexpected error',
          content: { 'application/json': { schema: errorEnvelopeSchema } },
        },
      },
    });

    const handler: RequestHandler = async (req, res) => {
      const ctx = {
        params: validate('params', params, req.params) as Infer<P>,
        query: validate('query', query, req.query) as Infer<Q>,
        body: validate('body', body, req.body) as Infer<B>,
        req,
        res,
      };
      const result = await spec.handler(ctx);
      const output = envelope.safeParse({
        data: result.data,
        ...(result.meta ? { meta: result.meta } : {}),
      });
      if (!output.success) {
        req.log.error(
          {
            route: `${spec.method.toUpperCase()} ${spec.path}`,
            issues: issuesToDetails('response', output.error),
          },
          'response failed its schema',
        );
        throw new AppError(500, 'INTERNAL', 'Something went wrong');
      }
      res.status(result.status ?? defaultStatus).json(output.data);
    };

    router[spec.method](spec.path, ...(spec.before ?? []), handler);
  }

  return { router, route, isRateLimitExempt: (path) => exempt.has(path) };
}
