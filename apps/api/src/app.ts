import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts';
import { resolveRequestId } from './middleware/request-id.ts';
import { healthRouter, type HealthDeps } from './routes/health.ts';

export interface AppDeps {
  logger: Logger;
  health: HealthDeps;
}

export function createApp({ logger, health }: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false); // set to the load balancer hop count in Phase 2

  app.use((req, res, next) => {
    const requestId = resolveRequestId(req);
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => String(res.getHeader('X-Request-Id')),
      customProps: (_req, res) => ({ requestId: res.getHeader('X-Request-Id') }),
      autoLogging: { ignore: (req) => req.url === '/api/v1/health' },
    }),
  );
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));

  const v1 = express.Router();
  v1.use(healthRouter(health));
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
