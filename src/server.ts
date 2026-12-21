import { createApp } from './app';
import { env } from './config/env';
import { closeDatabase, verifyDatabaseConnection } from './db/database';
import { logger } from './logger';

async function start(): Promise<void> {
  await verifyDatabaseConnection();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`Work Order API listening on port ${env.PORT}`);
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close((error) => {
      void closeDatabase().finally(() => {
        if (error) {
          logger.error(error, 'Error while closing HTTP server');
          process.exit(1);
        }
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error: unknown) => {
  logger.error(error, 'Failed to start server');
  process.exit(1);
});
