import { db } from '../../db/database';
import { InvalidStatusTransitionError, NotFoundError } from '../../errors/app-error';
import { mapPostgresError } from '../../errors/pg-error-mapper';
import { allowedTransitions, canTransition } from './status-machine';
import {
  findWorkOrderById,
  findWorkOrderByIdForUpdate,
  insertStatusHistory,
  insertWorkOrder,
  listWorkOrders,
  updateWorkOrderOwner,
  updateWorkOrderStatus,
  type WorkOrderRow,
} from './work-order.repository';
import type {
  CreateWorkOrderBody,
  ListWorkOrdersQuery,
  PaginationMeta,
  UpdateOwnerBody,
  UpdateStatusBody,
  WorkOrderResponse,
} from './work-order.schemas';

function toWorkOrderResponse(row: WorkOrderRow): WorkOrderResponse {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    status: row.status,
    ownerId: row.owner_id,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function createWorkOrder(input: CreateWorkOrderBody): Promise<WorkOrderResponse> {
  try {
    const row = await insertWorkOrder({
      title: input.title,
      description: input.description,
      priority: input.priority,
      ownerId: input.ownerId ?? null,
    });
    return toWorkOrderResponse(row);
  } catch (error) {
    throw mapPostgresError(error) ?? error;
  }
}

export async function getWorkOrder(id: string): Promise<WorkOrderResponse> {
  const row = await findWorkOrderById(id);
  if (!row) {
    throw new NotFoundError('Work order not found');
  }
  return toWorkOrderResponse(row);
}

export async function listWorkOrdersPage(query: ListWorkOrdersQuery): Promise<{
  data: WorkOrderResponse[];
  meta: PaginationMeta;
}> {
  const { rows, total } = await listWorkOrders(query);
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    data: rows.map(toWorkOrderResponse),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  };
}

export async function changeWorkOrderStatus(
  id: string,
  input: UpdateStatusBody,
): Promise<WorkOrderResponse> {
  return db.transaction().execute(async (trx) => {
    const current = await findWorkOrderByIdForUpdate(id, trx);
    if (!current) {
      throw new NotFoundError('Work order not found');
    }

    if (!canTransition(current.status, input.status)) {
      throw new InvalidStatusTransitionError(
        current.status,
        input.status,
        allowedTransitions(current.status),
      );
    }

    const updatedAt = new Date();
    const updated = await updateWorkOrderStatus(id, input.status, updatedAt, trx);
    await insertStatusHistory(
      {
        workOrderId: id,
        fromStatus: current.status,
        toStatus: input.status,
      },
      trx,
    );

    return toWorkOrderResponse(updated);
  });
}

export async function changeWorkOrderOwner(
  id: string,
  input: UpdateOwnerBody,
): Promise<WorkOrderResponse> {
  try {
    return await db.transaction().execute(async (trx) => {
      const current = await findWorkOrderByIdForUpdate(id, trx);
      if (!current) {
        throw new NotFoundError('Work order not found');
      }

      if (current.owner_id === input.ownerId) {
        return toWorkOrderResponse(current);
      }

      const updated = await updateWorkOrderOwner(id, input.ownerId, new Date(), trx);
      return toWorkOrderResponse(updated);
    });
  } catch (error) {
    throw mapPostgresError(error) ?? error;
  }
}
