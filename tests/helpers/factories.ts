import request from 'supertest';
import type { Express } from 'express';

export async function createUser(app: Express, overrides: { name?: string; email?: string } = {}) {
  const response = await request(app)
    .post('/api/users')
    .send({
      name: overrides.name ?? 'Alex Rivera',
      email: overrides.email ?? `alex.${Date.now()}.${Math.random()}@example.com`,
    });

  if (response.status !== 201) {
    throw new Error(`Failed to create user: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.data as { id: string; name: string; email: string };
}

export async function createWorkOrder(app: Express, overrides: Record<string, unknown> = {}) {
  const response = await request(app)
    .post('/api/work-orders')
    .send({
      title: 'Replace HVAC filter',
      description: 'Building B, 3rd floor',
      priority: 'HIGH',
      ...overrides,
    });

  if (response.status !== 201) {
    throw new Error(
      `Failed to create work order: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }

  return response.body.data as {
    id: string;
    title: string;
    status: string;
    ownerId: string | null;
    updatedAt: string;
  };
}
