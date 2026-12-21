import { ConflictError, ReferenceNotFoundError, type AppError } from './app-error';

interface PostgresError {
  code?: string;
  constraint?: string;
}

function isPostgresError(error: unknown): error is PostgresError {
  return typeof error === 'object' && error !== null && 'code' in error;
}

export function mapPostgresError(error: unknown): AppError | undefined {
  if (!isPostgresError(error) || !error.constraint) {
    return undefined;
  }

  if (error.code === '23503' && error.constraint === 'work_orders_owner_id_fkey') {
    return new ReferenceNotFoundError('Owner does not exist');
  }

  if (error.code === '23505' && error.constraint === 'users_email_lower_key') {
    return new ConflictError('A user with this email already exists');
  }

  return undefined;
}
