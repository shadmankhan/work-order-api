import type { NextFunction, Request, Response } from 'express';
import { AppError, MalformedJsonError } from './app-error';
import { mapPostgresError } from './pg-error-mapper';
import { logger } from '../logger';

function isMalformedJson(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    (error as { type?: string }).type === 'entity.parse.failed'
  );
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const mapped =
    error instanceof AppError
      ? error
      : isMalformedJson(error)
        ? new MalformedJsonError()
        : mapPostgresError(error);

  if (mapped) {
    res.status(mapped.statusCode).json({
      error: {
        code: mapped.code,
        message: mapped.message,
        ...(mapped.details !== undefined ? { details: mapped.details } : {}),
      },
    });
    return;
  }

  logger.error(error, 'Unhandled error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
}
