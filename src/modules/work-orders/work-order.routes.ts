import { Router } from 'express';
import { validate } from '../../middleware/validate';
import {
  createWorkOrderHandler,
  getWorkOrderHandler,
  listWorkOrdersHandler,
  updateOwnerHandler,
  updateStatusHandler,
} from './work-order.controller';
import {
  createWorkOrderBodySchema,
  listWorkOrdersQuerySchema,
  updateOwnerBodySchema,
  updateStatusBodySchema,
  workOrderIdParamsSchema,
} from './work-order.schemas';

export const workOrderRouter = Router();

workOrderRouter.post('/', validate({ body: createWorkOrderBodySchema }), createWorkOrderHandler);
workOrderRouter.get('/', validate({ query: listWorkOrdersQuerySchema }), listWorkOrdersHandler);
workOrderRouter.get('/:id', validate({ params: workOrderIdParamsSchema }), getWorkOrderHandler);
workOrderRouter.patch(
  '/:id/status',
  validate({ params: workOrderIdParamsSchema, body: updateStatusBodySchema }),
  updateStatusHandler,
);
workOrderRouter.patch(
  '/:id/owner',
  validate({ params: workOrderIdParamsSchema, body: updateOwnerBodySchema }),
  updateOwnerHandler,
);
