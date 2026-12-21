import express from 'express';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { verifyDatabaseConnection } from './db/database';
import { buildOpenApiDocument } from './docs/openapi';
import { errorHandler, notFoundHandler } from './errors/error-handler';
import { logger } from './logger';
import { userRouter } from './modules/users/user.routes';
import { workOrderRouter } from './modules/work-orders/work-order.routes';

export function createApp() {
  const app = express();
  const openApiDocument = buildOpenApiDocument();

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

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.use('/api/users', userRouter);
  app.use('/api/work-orders', workOrderRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
