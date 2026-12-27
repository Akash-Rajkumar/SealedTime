import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '@sealedtime/contracts';
import { env } from './lib/env.js';
import type { SystemPublicKeys } from './lib/keys.js';
import { logger } from './lib/logger.js';
import {
  createSupabaseAuthAdapter,
  createSupabaseExamAdapter,
  type ApiAuthAdapter,
  type ApiExamAdapter,
} from './lib/supabase.js';
import { errorHandler } from './middleware/error.js';
import { createApiRouter } from './routes/index.js';

export interface CreateAppOptions {
  rateLimitMax?: number;
  publicCopiesRateLimitMax?: number;
  handoffLookupRateLimitMax?: number;
  demoMode?: boolean;
  authAdapter?: ApiAuthAdapter;
  examAdapter?: ApiExamAdapter;
  getSystemKeys?: () => SystemPublicKeys;
  authorityInviteCode?: string;
  now?: () => Date;
}

function redactRequestPath(path: string): string {
  return path
    .replace(/^(\/api\/v1)?\/public\/copies\/[^/]+/, '$1/public/copies/[REDACTED]')
    .replace(/^(\/api\/v1)?\/handoffs\/[^/]+/, '$1/handoffs/[REDACTED]');
}

export function createApp(options: CreateAppOptions = {}): Express {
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
      max: options.rateLimitMax ?? 300,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(ERROR_CODES.RATE_LIMITED).json({
          ok: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests, please try again later.',
          },
        });
      },
    })
  );

  app.use((req, _res, next) => {
    logger.debug({ method: req.method, path: redactRequestPath(req.path) }, 'request');
    next();
  });

  const authAdapter = options.authAdapter ?? createSupabaseAuthAdapter();
  const examAdapter = options.examAdapter ?? createSupabaseExamAdapter();
  app.use(
    '/api/v1',
    createApiRouter({
      auth: authAdapter,
      exams: examAdapter,
      getSystemKeys: options.getSystemKeys,
      authorityInviteCode: options.authorityInviteCode,
      publicCopiesRateLimitMax: options.publicCopiesRateLimitMax,
      handoffLookupRateLimitMax: options.handoffLookupRateLimitMax,
      demoMode: options.demoMode,
      now: options.now,
    })
  );
  app.use('/api/v1', (_req, res) => {
    res.status(ERROR_CODES.NOT_FOUND).json({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  });
  app.use((_req, res) => {
    res.status(ERROR_CODES.NOT_FOUND).json({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  });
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
