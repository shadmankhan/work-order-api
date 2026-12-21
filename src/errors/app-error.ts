export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class MalformedJsonError extends AppError {
  constructor() {
    super(400, 'MALFORMED_JSON', 'Request body is not valid JSON');
    this.name = 'MalformedJsonError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super(409, 'CONFLICT', message, details);
    this.name = 'ConflictError';
  }
}

export class InvalidStatusTransitionError extends AppError {
  constructor(from: string, to: string, allowed: readonly string[]) {
    super(409, 'INVALID_STATUS_TRANSITION', `Cannot change status from ${from} to ${to}`, {
      from,
      to,
      allowed,
    });
    this.name = 'InvalidStatusTransitionError';
  }
}

export class ReferenceNotFoundError extends AppError {
  constructor(message: string) {
    super(422, 'REFERENCE_NOT_FOUND', message);
    this.name = 'ReferenceNotFoundError';
  }
}
