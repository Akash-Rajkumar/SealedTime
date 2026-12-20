import type { NextFunction, Request, Response } from 'express';
import type { Profile } from '@sealedtime/contracts';
import type { ApiAuthAdapter } from '../lib/supabase.js';
import { AppError } from './error.js';

export interface AuthenticatedLocals {
  userId?: string;
  profile?: Profile;
}

function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

export function requireAuth(auth: ApiAuthAdapter) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        next(new AppError('UNAUTHENTICATED', 'Missing or invalid authorization token'));
        return;
      }
      const userId = await auth.getUserIdFromToken(token);
      if (!userId) {
        next(new AppError('UNAUTHENTICATED', 'Invalid or expired authorization token'));
        return;
      }
      (res.locals as AuthenticatedLocals).userId = userId;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireProfile(auth: ApiAuthAdapter) {
  return async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const locals = res.locals as AuthenticatedLocals;
      if (!locals.userId) {
        next(new AppError('UNAUTHENTICATED', 'Missing authenticated user'));
        return;
      }
      const profile = await auth.getProfileById(locals.userId);
      if (!profile) {
        next(new AppError('FORBIDDEN', 'User profile is not enrolled'));
        return;
      }
      locals.profile = profile;
      next();
    } catch (err) {
      next(err);
    }
  };
}
