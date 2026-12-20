import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed.',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    });
  }

  const mongoErr = err as { code?: number; name?: string; keyPattern?: Record<string, unknown>; message?: string };
  if (mongoErr?.code === 11000) {
    const fields = Object.keys(mongoErr.keyPattern ?? {});
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: `Duplicate value for ${fields.join(', ') || 'unique field'}.`,
      },
    });
  }

  if (mongoErr?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_ID',
        message: 'Invalid identifier format.',
      },
    });
  }

  if (!env.isTest) {
    console.error('[Unhandled Error]', err);
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.isProd ? 'An unexpected server error occurred.' : (mongoErr?.message ?? 'Internal server error'),
    },
  });
}

export function notFoundHandler(_req: Request, res: Response): Response {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
    },
  });
}
