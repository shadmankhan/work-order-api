import type { Kysely, Selectable } from 'kysely';
import { db } from '../../db/database';
import type { Database, UsersTable } from '../../db/types';

export type UserRow = Selectable<UsersTable>;

type DbExecutor = Kysely<Database>;

export async function insertUser(
  input: { name: string; email: string },
  executor: DbExecutor = db,
): Promise<UserRow> {
  return executor
    .insertInto('users')
    .values({ name: input.name, email: input.email })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function findUserById(
  id: string,
  executor: DbExecutor = db,
): Promise<UserRow | undefined> {
  return executor.selectFrom('users').selectAll().where('id', '=', id).executeTakeFirst();
}
