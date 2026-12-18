import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Db } from '@231cloud/db/client';
import type { JobSender } from '@231cloud/jobs/boss';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { csrfTokenValid, originCheck } from './auth/csrf.ts';
import { createSessionService } from './auth/session.ts';
import { createApiRouter, type ApiRouter, type RouteInfo } from './http/define-route.ts';
import { requireJson } from './http/require-json.ts';
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts';
import { resolveRequestId } from './middleware/request-id.ts';
import {
  buildDocument,
  createRegistry,
  type OpenApiDocument,
} from './openapi/registry.ts';
import type { LimiterFactory } from './rate-limit/limiter.ts';
import { rateLimit } from './rate-limit/middleware.ts';
import { createAuthService } from './modules/auth/service.ts';
import { registerAuthRoutes } from './modules/auth/router.ts';
import { createMeService } from './modules/me/service.ts';
import { registerMeRoutes } from './modules/me/router.ts';
import { createOrganizationService } from './modules/organizations/service.ts';
import { registerOrganizationRoutes } from './modules/organizations/router.ts';
import { createProjectService } from './modules/projects/service.ts';
import { registerProjectRoutes } from './modules/projects/router.ts';
import { registerHealthRoute, type HealthDeps } from './routes/health.ts';
import { mountOpenApiRoute } from './routes/openapi.ts';
import { authorizeOrganization } from './tenancy/membership.ts';

export const API_BASE = '/api/v1';

/** Per-IP ceiling for the whole API (C8): generous because of carrier-grade NAT. */
export const API_IP_LIMIT = { name: 'api-ip', points: 600, durationSeconds: 60 } as const;

export interface AppDeps {
  logger: Logger;
  health: HealthDeps;
  limiterFactory: LimiterFactory;
  db: Db;
  /** Enqueues jobs (emails) inside database transactions. */
  jobs: JobSender;
  /** Signs CSRF tokens (≥ 32 characters). */
  sessionSecret: string;
  /** The web app's URL: the only Origin allowed on unsafe requests. */
  appUrl: string;
  /** Customer sites are served at `<slug>.<sitesDomain>` (default `site.231cloud.online`). */
  sitesDomain?: string;
  /** Clock (tests move it to check expiry). */
  now?: () => Date;
  /** Proxies in front of the API whose X-Forwarded-For we trust (0 = none). */
  trustProxyHops?: number;
  /** Serve GET /api/v1/openapi.json (never in production). */
  exposeOpenApi?: boolean;
  /** Override the per-IP limit (tests). */
  ipLimit?: { points: number; durationSeconds: number };
  /** Extra routes on the full middleware stack (tests). */
  registerRoutes?: (api: ApiRouter) => void;
}

export interface ApiApp {
  app: Express;
  openApiDocument: () => OpenApiDocument;
  /** Every API route with its auth and organization settings (tenancy tests). */
  routes: () => readonly RouteInfo[];
}

export function createApp(deps: AppDeps): ApiApp {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', deps.trustProxyHops ?? 0);

  app.use((req, res, next) => {
    const requestId = resolveRequestId(req);
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });
  app.use(
    pinoHttp({
      logger: deps.logger,
      genReqId: (_req, res) => String(res.getHeader('X-Request-Id')),
      customProps: (_req, res) => ({ requestId: res.getHeader('X-Request-Id') }),
      autoLogging: { ignore: (req) => req.url === `${API_BASE}/health` },
    }),
  );
  app.use(helmet());
  app.use(requireJson);
  app.use(express.json({ limit: '1mb' }));

  const now = deps.now ?? (() => new Date());
  const sessions = createSessionService({
    db: deps.db,
    sessionSecret: deps.sessionSecret,
    now,
  });
  const registry = createRegistry();
  const api = createApiRouter(registry, API_BASE, {
    authenticate: sessions.authenticate,
    csrfTokenValid,
    authorizeOrganization: (input) => authorizeOrganization(deps.db, input),
  });
  api.router.use(
    rateLimit(deps.limiterFactory, {
      ...API_IP_LIMIT,
      ...deps.ipLimit,
      skip: (req) => api.isRateLimitExempt(req.path),
    }),
  );
  api.router.use(originCheck(deps.appUrl));
  registerHealthRoute(api, deps.health);
  registerAuthRoutes(
    api,
    createAuthService({
      db: deps.db,
      jobs: deps.jobs,
      sessions,
      limiterFactory: deps.limiterFactory,
    }),
  );
  registerMeRoutes(api, createMeService({ db: deps.db, now }));
  registerOrganizationRoutes(
    api,
    createOrganizationService({ db: deps.db, limiterFactory: deps.limiterFactory }),
  );
  registerProjectRoutes(
    api,
    createProjectService({
      db: deps.db,
      limiterFactory: deps.limiterFactory,
      sitesDomain: deps.sitesDomain ?? 'site.231cloud.online',
      now,
    }),
    deps.db,
  );
  deps.registerRoutes?.(api);

  let cached: OpenApiDocument | undefined;
  const openApiDocument = () => (cached ??= buildDocument(registry, deps.health.version));
  if (deps.exposeOpenApi) mountOpenApiRoute(api.router, openApiDocument);

  app.use(API_BASE, api.router);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return { app, openApiDocument, routes: api.routes };
}
