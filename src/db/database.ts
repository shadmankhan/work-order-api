import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { getDatabaseUrl } from '../config/env';
import type { Database } from './types';

export const pool = new Pool({
  connectionString: getDatabaseUrl(),
});

export const db = new Kysely<Database>({
  dialect: new PostgresDialect({ pool }),
});

export async function verifyDatabaseConnection(): Promise<void> {
  await pool.query('select 1');
}

export async function closeDatabase(): Promise<void> {
  await db.destroy();
  if (!pool.ended) {
    await pool.end();
  }
}
