import request from 'supertest';
import { createApp } from '../../src/app';
import { truncateAll } from '../helpers/db';

const app = createApp();

describe('POST /api/users', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it('creates a user', async () => {
    const response = await request(app).post('/api/users').send({
      name: 'Alex Rivera',
      email: 'alex.rivera@example.com',
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: 'Alex Rivera',
      email: 'alex.rivera@example.com',
    });
    expect(response.body.data.id).toEqual(expect.any(String));
    expect(response.body.data.createdAt).toEqual(expect.any(String));
  });

  it('rejects a missing name', async () => {
    const response = await request(app).post('/api/users').send({
      email: 'alex.rivera@example.com',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a blank email', async () => {
    const response = await request(app).post('/api/users').send({
      name: 'Alex Rivera',
      email: '   ',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await request(app).post('/api/users').send({
      name: 'Alex Rivera',
      email: 'Alex.Rivera@example.com',
    });

    const response = await request(app).post('/api/users').send({
      name: 'Alex Again',
      email: 'alex.rivera@example.com',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });
});
