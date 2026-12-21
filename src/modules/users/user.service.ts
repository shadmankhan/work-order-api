import { mapPostgresError } from '../../errors/pg-error-mapper';
import { insertUser } from './user.repository';
import type { CreateUserBody, UserResponse } from './user.schemas';

function toUserResponse(row: {
  id: string;
  name: string;
  email: string;
  created_at: Date;
}): UserResponse {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at.toISOString(),
  };
}

export async function createUser(input: CreateUserBody): Promise<UserResponse> {
  try {
    const row = await insertUser(input);
    return toUserResponse(row);
  } catch (error) {
    throw mapPostgresError(error) ?? error;
  }
}
