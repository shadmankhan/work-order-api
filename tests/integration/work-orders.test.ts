import request from 'supertest';
import { sql } from 'kysely';
import { createApp } from '../../src/app';
import { db } from '../../src/db/database';
import { truncateAll } from '../helpers/db';
import { createUser, createWorkOrder } from '../helpers/factories';

const app = createApp();
const unknownId = '11111111-1111-4111-8111-111111111111';

describe('work orders API', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  describe('POST /api/work-orders', () => {
    it('creates a work order without an owner', async () => {
      const response = await request(app).post('/api/work-orders').send({
        title: 'Replace HVAC filter',
        description: 'Building B, 3rd floor',
        priority: 'HIGH',
      });

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        title: 'Replace HVAC filter',
        description: 'Building B, 3rd floor',
        priority: 'HIGH',
        status: 'OPEN',
        ownerId: null,
      });
    });

    it('creates a work order with an owner', async () => {
      const user = await createUser(app);
      const workOrder = await createWorkOrder(app, { ownerId: user.id });

      expect(workOrder.ownerId).toBe(user.id);
      expect(workOrder.status).toBe('OPEN');
    });

    it.each([
      ['missing title', { description: 'Desc', priority: 'LOW' }],
      ['blank title', { title: '   ', description: 'Desc', priority: 'LOW' }],
      ['title too long', { title: 'a'.repeat(201), description: 'Desc', priority: 'LOW' }],
      ['missing description', { title: 'Title', priority: 'LOW' }],
      ['blank description', { title: 'Title', description: '  ', priority: 'LOW' }],
      ['description too long', { title: 'Title', description: 'a'.repeat(5001), priority: 'LOW' }],
      ['invalid priority', { title: 'Title', description: 'Desc', priority: 'URGENT' }],
      [
        'unknown body field',
        { title: 'Title', description: 'Desc', priority: 'LOW', owner_id: unknownId },
      ],
    ])('rejects %s', async (_name, body) => {
      const response = await request(app).post('/api/work-orders').send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts a title of exactly 200 characters', async () => {
      const response = await request(app)
        .post('/api/work-orders')
        .send({
          title: 'a'.repeat(200),
          description: 'Desc',
          priority: 'LOW',
        });

      expect(response.status).toBe(201);
    });

    it('accepts a description of exactly 5000 characters', async () => {
      const response = await request(app)
        .post('/api/work-orders')
        .send({
          title: 'Title',
          description: 'a'.repeat(5000),
          priority: 'LOW',
        });

      expect(response.status).toBe(201);
    });

    it('rejects a non-existent owner', async () => {
      const response = await request(app).post('/api/work-orders').send({
        title: 'Title',
        description: 'Desc',
        priority: 'LOW',
        ownerId: unknownId,
      });

      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe('REFERENCE_NOT_FOUND');
    });

    it('rejects malformed JSON', async () => {
      const response = await request(app)
        .post('/api/work-orders')
        .set('Content-Type', 'application/json')
        .send('{"title":');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MALFORMED_JSON');
    });
  });

  describe('GET /api/work-orders/:id', () => {
    it('returns a work order', async () => {
      const created = await createWorkOrder(app);
      const response = await request(app).get(`/api/work-orders/${created.id}`);

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(created.id);
    });

    it('returns 404 for an unknown id', async () => {
      const response = await request(app).get(`/api/work-orders/${unknownId}`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 for a malformed id', async () => {
      const response = await request(app).get('/api/work-orders/not-a-uuid');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/work-orders', () => {
    it('filters by status and priority and returns pagination meta', async () => {
      await createWorkOrder(app, { title: 'One', priority: 'HIGH' });
      const inProgress = await createWorkOrder(app, { title: 'Two', priority: 'HIGH' });
      await request(app)
        .patch(`/api/work-orders/${inProgress.id}/status`)
        .send({ status: 'IN_PROGRESS' });
      await createWorkOrder(app, { title: 'Three', priority: 'LOW' });

      const response = await request(app).get(
        '/api/work-orders?status=OPEN&priority=HIGH&page=1&limit=10',
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].title).toBe('One');
      expect(response.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
    });

    it('returns a stable order across pages with no duplicates or gaps', async () => {
      const created = [];
      for (let index = 0; index < 5; index += 1) {
        created.push(await createWorkOrder(app, { title: `Order ${index}` }));
      }

      const page1 = await request(app).get('/api/work-orders?page=1&limit=2');
      const page2 = await request(app).get('/api/work-orders?page=2&limit=2');
      const page3 = await request(app).get('/api/work-orders?page=3&limit=2');

      const ids = [...page1.body.data, ...page2.body.data, ...page3.body.data].map(
        (row: { id: string }) => row.id,
      );

      expect(ids).toHaveLength(5);
      expect(new Set(ids).size).toBe(5);
      expect(page1.body.meta.total).toBe(5);
      expect(page1.body.meta.totalPages).toBe(3);
    });

    it('orders rows with the same created_at by id descending', async () => {
      const first = await createWorkOrder(app, { title: 'First' });
      const second = await createWorkOrder(app, { title: 'Second' });
      const shared = new Date('2026-01-01T00:00:00.000Z');

      await sql`
        UPDATE work_orders
        SET created_at = ${shared}
        WHERE id IN (${first.id}::uuid, ${second.id}::uuid)
      `.execute(db);

      const response = await request(app).get('/api/work-orders?limit=10');
      const ids = response.body.data.map((row: { id: string }) => row.id);
      const expected = [first.id, second.id].sort().reverse();

      expect(ids).toEqual(expected);
    });

    it('returns an empty page beyond the last page', async () => {
      await createWorkOrder(app);
      const response = await request(app).get('/api/work-orders?page=9&limit=10');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
      expect(response.body.meta.total).toBe(1);
    });

    it.each([
      ['invalid status', '/api/work-orders?status=DONE'],
      ['invalid priority', '/api/work-orders?priority=URGENT'],
      ['invalid page', '/api/work-orders?page=0'],
      ['invalid limit', '/api/work-orders?limit=101'],
    ])('rejects %s', async (_name, url) => {
      const response = await request(app).get(url);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/work-orders/:id/status', () => {
    it('follows a valid path through the state machine', async () => {
      const workOrder = await createWorkOrder(app);
      const path = ['IN_PROGRESS', 'ON_HOLD', 'IN_PROGRESS', 'COMPLETED'] as const;

      for (const status of path) {
        const response = await request(app)
          .patch(`/api/work-orders/${workOrder.id}/status`)
          .send({ status });

        expect(response.status).toBe(200);
        expect(response.body.data.status).toBe(status);
      }
    });

    it.each([
      ['COMPLETED', 'OPEN'],
      ['OPEN', 'COMPLETED'],
      ['OPEN', 'OPEN'],
    ])('rejects %s -> %s', async (from, to) => {
      const workOrder = await createWorkOrder(app);

      if (from === 'COMPLETED') {
        await request(app)
          .patch(`/api/work-orders/${workOrder.id}/status`)
          .send({ status: 'IN_PROGRESS' });
        await request(app)
          .patch(`/api/work-orders/${workOrder.id}/status`)
          .send({ status: 'COMPLETED' });
      }

      const response = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/status`)
        .send({ status: to });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });

    it('rejects a missing status field', async () => {
      const workOrder = await createWorkOrder(app);
      const response = await request(app).patch(`/api/work-orders/${workOrder.id}/status`).send({});

      expect(response.status).toBe(400);
    });

    it('rejects an unknown status value', async () => {
      const workOrder = await createWorkOrder(app);
      const response = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/status`)
        .send({ status: 'DONE' });

      expect(response.status).toBe(400);
    });

    it('returns 404 for an unknown id', async () => {
      const response = await request(app)
        .patch(`/api/work-orders/${unknownId}/status`)
        .send({ status: 'IN_PROGRESS' });

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/work-orders/:id/owner', () => {
    it('assigns and unassigns an owner', async () => {
      const user = await createUser(app);
      const workOrder = await createWorkOrder(app);

      const assigned = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/owner`)
        .send({ ownerId: user.id });

      expect(assigned.status).toBe(200);
      expect(assigned.body.data.ownerId).toBe(user.id);
      expect(assigned.body.data.status).toBe('OPEN');
      expect(new Date(assigned.body.data.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(workOrder.updatedAt).getTime(),
      );

      const unassigned = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/owner`)
        .send({ ownerId: null });

      expect(unassigned.status).toBe(200);
      expect(unassigned.body.data.ownerId).toBeNull();
    });

    it('returns 200 and leaves updatedAt unchanged when the owner is already set', async () => {
      const user = await createUser(app);
      const workOrder = await createWorkOrder(app, { ownerId: user.id });

      const response = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/owner`)
        .send({ ownerId: user.id });

      expect(response.status).toBe(200);
      expect(response.body.data.updatedAt).toBe(workOrder.updatedAt);
    });

    it('allows owner changes on a completed work order', async () => {
      const user = await createUser(app);
      const workOrder = await createWorkOrder(app);
      await request(app)
        .patch(`/api/work-orders/${workOrder.id}/status`)
        .send({ status: 'IN_PROGRESS' });
      await request(app)
        .patch(`/api/work-orders/${workOrder.id}/status`)
        .send({ status: 'COMPLETED' });

      const response = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/owner`)
        .send({ ownerId: user.id });

      expect(response.status).toBe(200);
      expect(response.body.data.ownerId).toBe(user.id);
      expect(response.body.data.status).toBe('COMPLETED');
    });

    it('rejects a non-existent owner', async () => {
      const workOrder = await createWorkOrder(app);
      const response = await request(app)
        .patch(`/api/work-orders/${workOrder.id}/owner`)
        .send({ ownerId: unknownId });

      expect(response.status).toBe(422);
    });

    it('returns 404 for an unknown work order', async () => {
      const user = await createUser(app);
      const response = await request(app)
        .patch(`/api/work-orders/${unknownId}/owner`)
        .send({ ownerId: user.id });

      expect(response.status).toBe(404);
    });
  });
});
