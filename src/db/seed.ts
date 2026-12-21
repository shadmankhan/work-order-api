import { sql } from 'kysely';
import { closeDatabase, db } from './database';
import { logger } from '../logger';

const SEED_USERS = [
  { name: 'Alex Rivera', email: 'alex.rivera@example.com' },
  { name: 'Sam Chen', email: 'sam.chen@example.com' },
] as const;

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    throw new Error('Refusing to seed the test database');
  }

  await db.transaction().execute(async (trx) => {
    for (const user of SEED_USERS) {
      await sql`
        INSERT INTO users (name, email)
        SELECT ${user.name}, ${user.email}
        WHERE NOT EXISTS (
          SELECT 1 FROM users WHERE lower(email) = lower(${user.email})
        )
      `.execute(trx);
    }

    const users = await trx
      .selectFrom('users')
      .select(['id', 'email'])
      .where(
        'email',
        'in',
        SEED_USERS.map((user) => user.email),
      )
      .execute();

    const alex = users.find((user) => user.email === 'alex.rivera@example.com');
    const sam = users.find((user) => user.email === 'sam.chen@example.com');

    if (!alex || !sam) {
      throw new Error('Seed users were not created');
    }

    const existing = await trx
      .selectFrom('work_orders')
      .select(({ fn }) => fn.countAll<string>().as('count'))
      .executeTakeFirstOrThrow();

    if (Number(existing.count) > 0) {
      logger.info('Work orders already present; skipping work order seed');
      return;
    }

    await trx
      .insertInto('work_orders')
      .values([
        {
          title: 'Replace HVAC filter',
          description: 'Building B, 3rd floor',
          priority: 'HIGH',
          status: 'OPEN',
          owner_id: alex.id,
        },
        {
          title: 'Inspect fire extinguishers',
          description: 'Quarterly inspection for all floors',
          priority: 'MEDIUM',
          status: 'IN_PROGRESS',
          owner_id: sam.id,
        },
        {
          title: 'Restock first-aid kits',
          description: 'Lobby and warehouse kits are below minimum',
          priority: 'LOW',
          status: 'OPEN',
          owner_id: null,
        },
      ])
      .execute();
  });

  logger.info('Seed data applied');
}

seed()
  .then(async () => {
    await closeDatabase();
  })
  .catch(async (error: unknown) => {
    logger.error(error, 'Seed failed');
    await closeDatabase();
    process.exit(1);
  });
