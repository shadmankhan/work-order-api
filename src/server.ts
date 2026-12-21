import { createApp } from './app';
import { env } from './config/env';
import { logger } from './logger';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`Work Order API listening on port ${env.PORT}`);
});

function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down');
  server.close((error) => {
    if (error) {
      logger.error(error, 'Error while closing HTTP server');
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
