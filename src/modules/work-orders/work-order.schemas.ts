import { z } from 'zod';
import { WORK_ORDER_PRIORITIES, WORK_ORDER_STATUSES } from '../../db/types';
import type { WorkOrderPriority, WorkOrderStatus } from '../../db/types';

export const workOrderIdParamsSchema = z
  .object({
    id: z.uuid('Work order id must be a valid UUID'),
  })
  .strict();

export const createWorkOrderBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(200, 'Title must be at most 200 characters'),
    description: z
      .string()
      .trim()
      .min(1, 'Description is required')
      .max(5000, 'Description must be at most 5000 characters'),
    priority: z.enum(WORK_ORDER_PRIORITIES),
    ownerId: z.uuid('Owner id must be a valid UUID').nullable().optional(),
  })
  .strict();

export const listWorkOrdersQuerySchema = z
  .object({
    status: z.enum(WORK_ORDER_STATUSES).optional(),
    priority: z.enum(WORK_ORDER_PRIORITIES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const updateStatusBodySchema = z
  .object({
    status: z.enum(WORK_ORDER_STATUSES),
  })
  .strict();

export const updateOwnerBodySchema = z
  .object({
    ownerId: z.uuid('Owner id must be a valid UUID').nullable(),
  })
  .strict();

export type WorkOrderIdParams = z.infer<typeof workOrderIdParamsSchema>;
export type CreateWorkOrderBody = z.infer<typeof createWorkOrderBodySchema>;
export type ListWorkOrdersQuery = z.infer<typeof listWorkOrdersQuerySchema>;
export type UpdateStatusBody = z.infer<typeof updateStatusBodySchema>;
export type UpdateOwnerBody = z.infer<typeof updateOwnerBodySchema>;

export interface WorkOrderResponse {
  id: string;
  title: string;
  description: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
