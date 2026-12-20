import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './lib/env.js';
import { logger } from './lib/logger.js';
import { errorHandler } from './middleware/error.js';
import { createApiRouter } from './routes/index.js';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use((req, _res, next) => {
    logger.debug({ method: req.method, path: req.path }, 'request');
    next();
  });

  app.use('/api/v1', createApiRouter());
  app.use(errorHandler);

  return app;
}

export interface RegisteredRoute {
  method: string;
  path: string;
}

export function listRegisteredRoutes(app: Express): RegisteredRoute[] {
  const results: RegisteredRoute[] = [];
  const stack = (app as unknown as { _router?: { stack?: unknown[] } })._router?.stack ?? [];

  for (const layer of stack as Array<{
    name?: string;
    handle?: { stack?: unknown[] };
  }>) {
    if (layer.name === 'router' && layer.handle?.stack) {
      for (const routeLayer of layer.handle.stack as Array<{
        route?: { path: string; methods: Record<string, boolean> };
      }>) {
        if (routeLayer.route) {
          const methods = Object.keys(routeLayer.route.methods).filter(
            (m) => routeLayer.route?.methods[m]
          );
          for (const m of methods) {
            results.push({
              method: m.toUpperCase(),
              path: routeLayer.route.path,
            });
          }
        }
      }
    }
  }

  return results;
}
