import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES, type ErrorCode } from '@sealedtime/contracts';
import { logger } from '../lib/logger.js';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function notImplementedHandler(_req: Request, res: Response): void {
  res.status(ERROR_CODES.NOT_IMPLEMENTED).json({
    ok: false,
    error: {
      code: 'NOT_IMPLEMENTED',
      message: 'This endpoint is not implemented yet.',
    },
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(ERROR_CODES[err.code]).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  logger.error({ err }, 'Unhandled API error');
  res.status(ERROR_CODES.INTERNAL).json({
    ok: false,
    error: {
      code: 'INTERNAL',
      message: 'Internal server error',
    },
  });
}
