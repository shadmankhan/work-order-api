import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FileMigrationProvider, Migrator } from 'kysely';
import { closeDatabase, db } from './database';
import { logger } from '../logger';

async function migrate(direction: 'latest' | 'down'): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: path.join(__dirname, 'migrations'),
    }),
  });

  const { error, results } =
    direction === 'latest' ? await migrator.migrateToLatest() : await migrator.migrateDown();

  for (const result of results ?? []) {
    if (result.status === 'Success') {
      logger.info(
        { migration: result.migrationName, direction: result.direction },
        'Migration applied',
      );
    } else if (result.status === 'Error') {
      logger.error({ migration: result.migrationName }, 'Migration failed');
    }
  }

  if (error) {
    throw error;
  }
}

const direction = process.argv[2] === 'down' ? 'down' : 'latest';

migrate(direction)
  .then(async () => {
    await closeDatabase();
  })
  .catch(async (error: unknown) => {
    logger.error(error, 'Migration run failed');
    await closeDatabase();
    process.exit(1);
  });
