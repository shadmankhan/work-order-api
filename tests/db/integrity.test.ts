import request from 'supertest';
import { sql } from 'kysely';
import { createApp } from '../../src/app';
import { db } from '../../src/db/database';
import { truncateAll } from '../helpers/db';
import { createUser, createWorkOrder } from '../helpers/factories';

const app = createApp();

describe('database integrity and transactions', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it('rejects a blank title inserted directly', async () => {
    await expect(
      sql`
        INSERT INTO work_orders (title, description, priority)
        VALUES ('   ', 'Desc', 'LOW')
      `.execute(db),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('rejects a work order with a non-existent owner', async () => {
    await expect(
      sql`
        INSERT INTO work_orders (title, description, priority, owner_id)
        VALUES ('Title', 'Desc', 'LOW', '11111111-1111-4111-8111-111111111111')
      `.execute(db),
    ).rejects.toMatchObject({ code: '23503' });
  });

  it('sets owner_id to null when the owner is deleted', async () => {
    const user = await createUser(app);
    const workOrder = await createWorkOrder(app, { ownerId: user.id });

    await sql`DELETE FROM users WHERE id = ${user.id}::uuid`.execute(db);

    const row = await db
      .selectFrom('work_orders')
      .select('owner_id')
      .where('id', '=', workOrder.id)
      .executeTakeFirstOrThrow();

    expect(row.owner_id).toBeNull();
  });

  it('rejects a duplicate email that differs only by case', async () => {
    await createUser(app, { email: 'alex@example.com' });

    await expect(
      sql`
        INSERT INTO users (name, email)
        VALUES ('Alex Again', 'ALEX@example.com')
      `.execute(db),
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('rejects a history row whose statuses are the same', async () => {
    const workOrder = await createWorkOrder(app);

    await expect(
      sql`
        INSERT INTO work_order_status_history (work_order_id, from_status, to_status)
        VALUES (${workOrder.id}::uuid, 'OPEN', 'OPEN')
      `.execute(db),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('cascades history rows when a work order is deleted', async () => {
    const workOrder = await createWorkOrder(app);
    await request(app)
      .patch(`/api/work-orders/${workOrder.id}/status`)
      .send({ status: 'IN_PROGRESS' });

    await sql`DELETE FROM work_orders WHERE id = ${workOrder.id}::uuid`.execute(db);

    const history = await db
      .selectFrom('work_order_status_history')
      .selectAll()
      .where('work_order_id', '=', workOrder.id)
      .execute();

    expect(history).toHaveLength(0);
  });

  it('rolls back a status change when the history insert fails', async () => {
    const workOrder = await createWorkOrder(app);

    await sql`
      CREATE OR REPLACE FUNCTION fail_history_insert()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'forced history failure';
      END;
      $$ LANGUAGE plpgsql
    `.execute(db);

    await sql`
      CREATE TRIGGER fail_history_insert
      BEFORE INSERT ON work_order_status_history
      FOR EACH ROW
      EXECUTE FUNCTION fail_history_insert()
    `.execute(db);

    try {
      const response = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/status`)
        .send({ status: 'IN_PROGRESS' });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');

      const row = await db
        .selectFrom('work_orders')
        .select(['status', 'updated_at'])
        .where('id', '=', workOrder.id)
        .executeTakeFirstOrThrow();

      expect(row.status).toBe('OPEN');
      expect(row.updated_at.toISOString()).toBe(workOrder.updatedAt);

      const history = await db
        .selectFrom('work_order_status_history')
        .selectAll()
        .where('work_order_id', '=', workOrder.id)
        .execute();

      expect(history).toHaveLength(0);
    } finally {
      await sql`DROP TRIGGER IF EXISTS fail_history_insert ON work_order_status_history`.execute(
        db,
      );
      await sql`DROP FUNCTION IF EXISTS fail_history_insert()`.execute(db);
    }
  });

  it('allows only one of two concurrent status updates to succeed', async () => {
    const workOrder = await createWorkOrder(app);

    const [first, second] = await Promise.all([
      request(app).patch(`/api/work-orders/${workOrder.id}/status`).send({ status: 'IN_PROGRESS' }),
      request(app).patch(`/api/work-orders/${workOrder.id}/status`).send({ status: 'IN_PROGRESS' }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);

    const row = await db
      .selectFrom('work_orders')
      .select('status')
      .where('id', '=', workOrder.id)
      .executeTakeFirstOrThrow();
    expect(row.status).toBe('IN_PROGRESS');

    const history = await db
      .selectFrom('work_order_status_history')
      .selectAll()
      .where('work_order_id', '=', workOrder.id)
      .execute();
    expect(history).toHaveLength(1);
  });
});
