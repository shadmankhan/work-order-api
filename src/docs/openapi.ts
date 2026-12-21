import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { createUserBodySchema } from '../modules/users/user.schemas';
import {
  createWorkOrderBodySchema,
  listWorkOrdersQuerySchema,
  updateOwnerBodySchema,
  updateStatusBodySchema,
  workOrderIdParamsSchema,
} from '../modules/work-orders/work-order.schemas';

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

const errorSchema = registry.register(
  'ErrorResponse',
  z.object({
    error: z.object({
      code: z.string(),
      message: z.string(),
      details: z.unknown().optional(),
    }),
  }),
);

const userSchema = registry.register(
  'User',
  z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    createdAt: z.string(),
  }),
);

const workOrderSchema = registry.register(
  'WorkOrder',
  z.object({
    id: z.uuid(),
    title: z.string(),
    description: z.string(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED']),
    ownerId: z.uuid().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
);

function jsonResponse(description: string, schema: z.ZodType) {
  return {
    description,
    content: { 'application/json': { schema } },
  };
}

function errorResponse(description: string) {
  return jsonResponse(description, errorSchema);
}

registry.registerPath({
  method: 'post',
  path: '/api/users',
  summary: 'Create a user',
  request: {
    body: { content: { 'application/json': { schema: createUserBodySchema } } },
  },
  responses: {
    201: jsonResponse('User created', z.object({ data: userSchema })),
    400: errorResponse('Validation failed'),
    409: errorResponse('Email already exists'),
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/work-orders',
  summary: 'Create a work order',
  request: {
    body: { content: { 'application/json': { schema: createWorkOrderBodySchema } } },
  },
  responses: {
    201: jsonResponse('Work order created', z.object({ data: workOrderSchema })),
    400: errorResponse('Validation failed'),
    422: errorResponse('Owner does not exist'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/work-orders',
  summary: 'List work orders',
  request: { query: listWorkOrdersQuerySchema },
  responses: {
    200: jsonResponse(
      'Paginated work orders sorted by createdAt DESC, id DESC',
      z.object({
        data: z.array(workOrderSchema),
        meta: z.object({
          page: z.number(),
          limit: z.number(),
          total: z.number(),
          totalPages: z.number(),
        }),
      }),
    ),
    400: errorResponse('Invalid query'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/work-orders/{id}',
  summary: 'Get a work order by id',
  request: { params: workOrderIdParamsSchema },
  responses: {
    200: jsonResponse('Work order', z.object({ data: workOrderSchema })),
    400: errorResponse('Malformed id'),
    404: errorResponse('Work order not found'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/work-orders/{id}/status',
  summary: 'Change work order status',
  request: {
    params: workOrderIdParamsSchema,
    body: { content: { 'application/json': { schema: updateStatusBodySchema } } },
  },
  responses: {
    200: jsonResponse('Status updated', z.object({ data: workOrderSchema })),
    400: errorResponse('Validation failed'),
    404: errorResponse('Work order not found'),
    409: errorResponse('Invalid status transition'),
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/work-orders/{id}/owner',
  summary: 'Assign or unassign a work order owner',
  request: {
    params: workOrderIdParamsSchema,
    body: { content: { 'application/json': { schema: updateOwnerBodySchema } } },
  },
  responses: {
    200: jsonResponse('Owner updated', z.object({ data: workOrderSchema })),
    400: errorResponse('Validation failed'),
    404: errorResponse('Work order not found'),
    422: errorResponse('Owner does not exist'),
  },
});

registry.registerPath({
  method: 'get',
  path: '/health',
  summary: 'Liveness and database connectivity check',
  responses: {
    200: jsonResponse('Service is healthy', z.object({ status: z.literal('ok') })),
    503: jsonResponse('Database is unreachable', z.object({ status: z.literal('unavailable') })),
  },
});

export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'Work Order API',
      version: '1.0.0',
      description:
        'Create work orders, assign owners, change status, and list with filters and pagination.',
    },
    servers: [{ url: 'http://localhost:3000' }],
  });
}
