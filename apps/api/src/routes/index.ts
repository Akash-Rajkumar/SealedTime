import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getSystemPublicKeys, type SystemPublicKeys } from '../lib/keys.js';
import { createSupabaseAuthAdapter, type ApiAuthAdapter } from '../lib/supabase.js';
import { requireAuth, requireProfile, type AuthenticatedLocals } from '../middleware/auth.js';
import { notImplementedHandler } from '../middleware/error.js';

export interface ApiRouterDeps {
  auth?: ApiAuthAdapter;
  getSystemKeys?: () => SystemPublicKeys;
}

const publicCopiesLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      ok: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests, please try again later.',
      },
    });
  },
});

export function createApiRouter(deps: ApiRouterDeps = {}): Router {
  const router = Router();
  const auth = deps.auth ?? createSupabaseAuthAdapter();
  const resolveSystemKeys = deps.getSystemKeys ?? (() => getSystemPublicKeys());

  // 1
  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'ok',
        time: new Date().toISOString(),
      },
    });
  });

  // 2
  router.get('/system/keys', (_req, res, next) => {
    try {
      res.json({
        ok: true,
        data: resolveSystemKeys(),
      });
    } catch (err) {
      next(err);
    }
  });
  // 3
  router.post('/enroll', notImplementedHandler);
  // 4
  router.get('/me', requireAuth(auth), requireProfile(auth), (_req, res) => {
    const { profile } = res.locals as AuthenticatedLocals;
    res.json({
      ok: true,
      data: profile,
    });
  });
  // 5
  router.get('/participants', notImplementedHandler);
  // 6
  router.post('/exams', notImplementedHandler);
  // 7
  router.get('/exams', notImplementedHandler);
  // 8
  router.get('/exams/:id', notImplementedHandler);
  // 9
  router.post('/exams/:id/open-collection', notImplementedHandler);
  // 10
  router.post('/exams/:id/submissions', notImplementedHandler);
  // 11
  router.get('/exams/:id/submissions', notImplementedHandler);
  // 12
  router.post('/exams/:id/seal', notImplementedHandler);
  // 13
  router.get('/exams/:id/ciphertext', notImplementedHandler);
  // 14
  router.get('/exams/:id/my-share', notImplementedHandler);
  // 15
  router.post('/exams/:id/my-share/claim', notImplementedHandler);
  // 16
  router.get('/beacon/exams/:id', notImplementedHandler);
  // 17
  router.post('/exams/:id/fallback/approvals', notImplementedHandler);
  // 18
  router.post('/exams/:id/releases', notImplementedHandler);
  // 19
  router.get('/exams/:id/releases/mine', notImplementedHandler);
  // 20
  router.get('/exams/:id/release-status', notImplementedHandler);
  // 21
  router.post('/exams/:id/runs', notImplementedHandler);
  // 22
  router.get('/exams/:id/runs', notImplementedHandler);
  // 23
  router.get('/exams/:id/custody', notImplementedHandler);
  // 24
  router.post('/exams/:id/custody', notImplementedHandler);
  // 25
  router.get('/exams/:id/custody/verify', notImplementedHandler);
  // 26
  router.post('/exams/:id/handoffs', notImplementedHandler);
  // 27
  router.get('/handoffs/:code', notImplementedHandler);
  // 28
  router.post('/handoffs/:code/accept', notImplementedHandler);
  // 29
  router.post('/exams/:id/attribute', notImplementedHandler);
  // 30
  router.post('/exams/:id/close', notImplementedHandler);
  // 31
  router.get('/public/exams/:id/commitment', notImplementedHandler);
  // 32
  router.get('/public/exams/:id/reveal', notImplementedHandler);
  // 33
  router.post('/public/exams/:id/check-question', notImplementedHandler);
  // 34
  router.post('/demo/exams/:id/tamper', notImplementedHandler);
  // 35
  router.post('/demo/exams/:id/restore', notImplementedHandler);
  // 36
  router.post('/demo/exams/:id/set-release-in', notImplementedHandler);
  // 37
  router.get('/exams/:id/mission', notImplementedHandler);
  // 38
  router.post('/exams/:id/offline-kit', notImplementedHandler);
  // 39
  router.post('/exams/:id/runs/confirm', notImplementedHandler);
  // 40
  router.post('/exams/:id/attribute-token', notImplementedHandler);
  // 41
  router.get('/public/copies/:token', publicCopiesLimiter, notImplementedHandler);
  // 42
  router.post('/me/telegram/link', notImplementedHandler);
  // 43
  router.delete('/me/telegram', notImplementedHandler);
  // 44
  router.post('/demo/exams/:id/alert-test', notImplementedHandler);

  return router;
}
