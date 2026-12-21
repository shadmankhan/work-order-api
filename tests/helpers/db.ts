import { sql } from 'kysely';
import { closeDatabase, db } from '../../src/db/database';

export async function truncateAll(): Promise<void> {
  await sql`
    TRUNCATE TABLE work_order_status_history, work_orders, users
    RESTART IDENTITY CASCADE
  `.execute(db);
}

export async function closeTestDatabase(): Promise<void> {
  await closeDatabase();
}
