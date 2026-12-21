process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';

if (!process.env.TEST_DATABASE_URL) {
  process.env.TEST_DATABASE_URL = 'postgres://workorder:workorder@localhost:5432/work_orders_test';
}

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}
