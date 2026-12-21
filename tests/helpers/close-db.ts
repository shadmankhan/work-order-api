import { closeTestDatabase } from './db';

afterAll(async () => {
  await closeTestDatabase();
});
