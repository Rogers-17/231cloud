import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { dataEnvelopeSchema, errorEnvelopeSchema } from '@231cloud/contracts/envelope';
import type { Permission } from '@231cloud/contracts/organizations';
import type { User } from '@231cloud/db/schema/users';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { AppError } from '../errors.ts';
import type { OrgContext } from '../tenancy/membership.ts';
import { issuesToDetails, type RequestPart } from './validation.ts';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Infer<S> = S extends z.ZodType ? z.output<S> : undefined;

const UNSAFE_METHODS = new Set<Method>(['post', 'put', 'patch', 'delete']);

/** The signed-in user for a request (routes declared with `auth`). */
export interface AuthContext {
  user: User;
  sessionId: string;
  csrfToken: string;
}

export type AuthMode = 'required' | 'optional' | undefined;
type AuthOf<A extends AuthMode> = A extends 'required'
  ? AuthContext
  : A extends 'optional'
    ? AuthContext | null
    : undefined;

/** How routes find the session and check the CSRF token (wired in `createApp`). */
export interface RouteAuth {
  authenticate: (req: Request, res: Response) => Promise<AuthContext | null>;
  csrfTokenValid: (req: Request, auth: AuthContext) => boolean;
  /** The membership check (`apps/api/src/tenancy/membership.ts`). */
  authorizeOrganization: (input: {
    userId: string;
    organizationId: string | null | undefined;
    permission: Permission;
    unsafe: boolean;
    /** The 404 message for outsiders and unknown ids ("Project not found."). */
    notFoundMessage?: string;
  }) => Promise<OrgContext>;
}

/**
 * Which organization a route acts on and what the caller must be allowed to do there.
 * By default the organization is the `:orgId` path parameter. `resolve` finds it from a
 * resource instead (`/projects/:projectId`); it must return null for an unknown or
 * malformed id, which answers 404 like an outsider's request. `notFoundMessage` names the
 * resource in that 404 (default "Organization not found.").
 */
export interface OrgSpec {
  permission: Permission;
  resolve?: (params: Record<string, string>) => Promise<string | null>;
  notFoundMessage?: string;
}
type OrgOf<O extends OrgSpec | undefined> = O extends OrgSpec ? OrgContext : undefined;

/** One entry of the route catalog (the cross-tenant suite walks it). */
export interface RouteInfo {
  method: Method;
  path: string;
  auth: AuthMode;
  org?: { permission: Permission; resolved: boolean; notFoundMessage?: string };
}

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
  A extends AuthMode,
  O extends OrgSpec | undefined = undefined,
> {
  method: Method;
  /** Express-style path relative to the API base, e.g. `/projects/:id`. */
  path: string;
  summary: string;
  tags?: string[];
  /**
   * `required`: 401 without a valid session. `optional`: the handler gets null instead.
   * Either way, unsafe methods with a session must send a valid `X-CSRF-Token`.
   */
  auth?: A;
  /**
   * Organization routes (needs `auth: 'required'`): runs the membership check after the
   * session and CSRF checks and before validation; the handler gets `org`. Non-members get
   * 404, members without `permission` get 403 (docs/SECURITY.md §2.1).
   */
  org?: O;
  request?: { params?: P; query?: Q; body?: B };
  response: {
    schema: D;
    /**
     * Every status the handler may return. The default is the **lowest** (JavaScript orders
     * numeric keys), so return `status` explicitly for the others. A `204` is sent with no
     * body (return `data: null`).
     */
    statuses: Record<number, string>;
    /** Route-specific error answers for the OpenAPI document, e.g. `{ 409: 'Address taken' }`. */
    errors?: Record<number, string>;
  };
  /** `false` exempts the route from the API-wide per-IP limit (health only). Literal paths only. */
  rateLimited?: false;
  /** Middleware run before authentication and validation, e.g. a stricter rate limit. */
  before?: RequestHandler[];
  handler: (ctx: {
    params: Infer<P>;
    query: Infer<Q>;
    body: Infer<B>;
    auth: AuthOf<A>;
    org: OrgOf<O>;
    req: Request;
    res: Response;
  }) => Promise<RouteResult<z.input<D>>>;
}

/** True for `z.strictObject` (unknown keys rejected), also behind `.refine()`. */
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

const errorContent = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorEnvelopeSchema } },
});

export interface ApiRouter {
  router: Router;
  /** True for paths registered with `rateLimited: false`. */
  isRateLimitExempt: (path: string) => boolean;
  /** Every route registered so far (tests check each one's tenancy). */
  routes: () => readonly RouteInfo[];
  route: <
    P extends z.ZodType | undefined = undefined,
    Q extends z.ZodType | undefined = undefined,
    B extends z.ZodType | undefined = undefined,
    D extends z.ZodType = z.ZodType,
    A extends AuthMode = undefined,
    O extends OrgSpec | undefined = undefined,
  >(
    spec: RouteSpec<P, Q, B, D, A, O>,
  ) => void;
}

/**
 * The only way to add an API route (docs/CONVENTIONS.md §3): checks the session and CSRF
 * token when asked; runs the organization membership check when asked; validates params,
 * query and body; validates and strips the response
 * (a route can't leak fields its schema doesn't list); wraps it in `{ data, meta? }`; and
 * documents it in the OpenAPI registry.
 */
export function createApiRouter(
  registry: OpenAPIRegistry,
  basePath: string,
  routeAuth?: RouteAuth,
): ApiRouter {
  const router = Router();
  const exempt = new Set<string>();
  const catalog: RouteInfo[] = [];

  function route<
    P extends z.ZodType | undefined,
    Q extends z.ZodType | undefined,
    B extends z.ZodType | undefined,
    D extends z.ZodType,
    A extends AuthMode,
    O extends OrgSpec | undefined,
  >(spec: RouteSpec<P, Q, B, D, A, O>): void {
    const name = `${spec.method.toUpperCase()} ${spec.path}`;
    const { params, query, body } = spec.request ?? {};
    if (body && !isStrictObject(body)) {
      throw new Error(`${name}: request body must be z.strictObject`);
    }
    if (spec.auth && !routeAuth) throw new Error(`${name}: auth needs a RouteAuth`);
    const orgSpec = spec.org as OrgSpec | undefined;
    if (orgSpec) {
      if (spec.auth !== 'required')
        throw new Error(`${name}: org needs auth: 'required'`);
      if (!orgSpec.resolve && !spec.path.includes(':orgId')) {
        throw new Error(`${name}: org needs an :orgId path parameter or a resolver`);
      }
    }
    catalog.push({
      method: spec.method,
      path: spec.path,
      auth: spec.auth,
      ...(orgSpec
        ? {
            org: {
              permission: orgSpec.permission,
              resolved: Boolean(orgSpec.resolve),
              ...(orgSpec.notFoundMessage
                ? { notFoundMessage: orgSpec.notFoundMessage }
                : {}),
            },
          }
        : {}),
    });
    if (spec.rateLimited === false) {
      if (spec.path.includes(':')) {
        throw new Error(`${spec.path}: rate-limit exemption needs a literal path`);
      }
      exempt.add(spec.path);
    }
    const statuses = Object.entries(spec.response.statuses);
    const defaultStatus = Number(statuses[0]?.[0] ?? 200);
    const envelope = dataEnvelopeSchema(spec.response.schema);
    const needsCsrf = spec.auth !== undefined && UNSAFE_METHODS.has(spec.method);

    registry.registerPath({
      method: spec.method,
      path: `${basePath}${toOpenApiPath(spec.path)}`,
      summary: spec.summary,
      ...(orgSpec
        ? {
            description: `Organization route: needs the \`${orgSpec.permission}\` permission.`,
          }
        : {}),
      ...(spec.tags ? { tags: spec.tags } : {}),
      ...(spec.auth === 'required' ? { security: [{ sessionCookie: [] }] } : {}),
      ...(spec.auth === 'optional' ? { security: [{ sessionCookie: [] }, {}] } : {}),
      request: {
        ...(params ? { params: params as never } : {}),
        ...(query ? { query: query as never } : {}),
        ...(needsCsrf
          ? {
              headers: z.object({
                'x-csrf-token': z.string().meta({
                  description: '`csrfToken` from GET /me (required with a session)',
                }),
              }),
            }
          : {}),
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
            status === '204'
              ? { description }
              : { description, content: { 'application/json': { schema: envelope } } },
          ]),
        ),
        ...(spec.request || needsCsrf ? { 400: errorContent('Invalid request') } : {}),
        ...(spec.auth === 'required' ? { 401: errorContent('Not signed in') } : {}),
        ...(UNSAFE_METHODS.has(spec.method) || orgSpec
          ? {
              403: errorContent(
                [
                  ...(UNSAFE_METHODS.has(spec.method)
                    ? ['Cross-site request or missing CSRF token']
                    : []),
                  ...(orgSpec ? ['your role lacks the permission'] : []),
                  ...(orgSpec && UNSAFE_METHODS.has(spec.method)
                    ? ['organization suspended']
                    : []),
                ].join('; '),
              ),
            }
          : {}),
        ...(orgSpec
          ? {
              404: errorContent(
                `${(orgSpec.notFoundMessage ?? 'Organization not found.').replace(/\.$/, '')} (or not yours)`,
              ),
            }
          : {}),
        ...Object.fromEntries(
          Object.entries(spec.response.errors ?? {}).map(([status, description]) => [
            status,
            errorContent(description),
          ]),
        ),
        ...(spec.rateLimited === false ? {} : { 429: errorContent('Too many requests') }),
        500: errorContent('Unexpected error'),
      },
    });

    const handler: RequestHandler = async (req, res) => {
      let auth: AuthContext | null | undefined;
      if (spec.auth && routeAuth) {
        auth = await routeAuth.authenticate(req, res);
        if (!auth && spec.auth === 'required') {
          throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
        }
        if (auth && !routeAuth.csrfTokenValid(req, auth)) {
          throw new AppError(403, 'CSRF_FAILED', 'Refresh the page and try again.');
        }
      }
      let org: OrgContext | undefined;
      if (orgSpec && auth && routeAuth) {
        const rawParams = req.params as Record<string, string>;
        org = await routeAuth.authorizeOrganization({
          userId: auth.user.id,
          organizationId: orgSpec.resolve
            ? await orgSpec.resolve(rawParams)
            : rawParams.orgId,
          permission: orgSpec.permission,
          unsafe: UNSAFE_METHODS.has(spec.method),
          ...(orgSpec.notFoundMessage
            ? { notFoundMessage: orgSpec.notFoundMessage }
            : {}),
        });
        req.log = req.log.child({ orgId: org.organization.id });
      }
      const ctx = {
        params: validate('params', params, req.params) as Infer<P>,
        query: validate('query', query, req.query) as Infer<Q>,
        body: validate('body', body, req.body) as Infer<B>,
        auth: auth as AuthOf<A>,
        org: org as OrgOf<O>,
        req,
        res,
      };
      const result = await spec.handler(ctx);
      const status = result.status ?? defaultStatus;
      if (status === 204) {
        res.status(204).end();
        return;
      }
      const output = envelope.safeParse({
        data: result.data,
        ...(result.meta ? { meta: result.meta } : {}),
      });
      if (!output.success) {
        req.log.error(
          { route: name, issues: issuesToDetails('response', output.error) },
          'response failed its schema',
        );
        throw new AppError(500, 'INTERNAL', 'Something went wrong');
      }
      res.status(status).json(output.data);
    };

    router[spec.method](spec.path, ...(spec.before ?? []), handler);
  }

  return {
    router,
    route,
    isRateLimitExempt: (path) => exempt.has(path),
    routes: () => catalog,
  };
}
