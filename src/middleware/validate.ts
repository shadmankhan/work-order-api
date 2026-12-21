import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../errors/app-error';

export interface ValidatedRequest {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues.map((issue) => ({
    path: issue.path.map(String).join('.') || 'body',
    message: issue.message,
  }));
}

export function validate(schemas: { body?: ZodType; params?: ZodType; query?: ZodType }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validated: ValidatedRequest = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        next(new ValidationError('Request validation failed', formatIssues(result.error.issues)));
        return;
      }
      validated.body = result.data;
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        next(new ValidationError('Request validation failed', formatIssues(result.error.issues)));
        return;
      }
      validated.params = result.data;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        next(new ValidationError('Request validation failed', formatIssues(result.error.issues)));
        return;
      }
      validated.query = result.data;
    }

    res.locals.validated = validated;
    next();
  };
}

export function getValidated<T>(res: Response): T {
  return res.locals.validated as T;
}
