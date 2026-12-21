import { promises as fs } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Kysely, PostgresDialect } from 'kysely';
import { FileMigrationProvider, Migrator } from 'kysely';
import { Pool } from 'pg';

export default async function globalSetup(): Promise<void> {
  dotenv.config({ quiet: true });
  process.env.NODE_ENV = 'test';

  const connectionString =
    process.env.TEST_DATABASE_URL ??
    'postgres://workorder:workorder@localhost:5432/work_orders_test';

  const db = new Kysely({
    dialect: new PostgresDialect({
      pool: new Pool({ connectionString }),
    }),
  });

  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: path.join(process.cwd(), 'src/db/migrations'),
    }),
  });

  const { error, results } = await migrator.migrateToLatest();

  for (const result of results ?? []) {
    if (result.status === 'Error') {
      await db.destroy();
      throw new Error(`Test migration failed: ${result.migrationName}`);
    }
  }

  if (error) {
    await db.destroy();
    throw error;
  }

  await db.destroy();
}
