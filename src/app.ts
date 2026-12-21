import express from 'express';
import pinoHttp from 'pino-http';
import { verifyDatabaseConnection } from './db/database';
import { logger } from './logger';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json());
  app.use(pinoHttp({ logger }));

  app.get('/health', async (_req, res) => {
    try {
      await verifyDatabaseConnection();
      res.status(200).json({ status: 'ok' });
    } catch (error) {
      logger.error(error, 'Health check failed');
      res.status(503).json({ status: 'unavailable' });
    }
  });

  return app;
}
