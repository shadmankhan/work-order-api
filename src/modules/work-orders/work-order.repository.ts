import type { Kysely, Selectable, Transaction } from 'kysely';
import { db } from '../../db/database';
import type { Database, WorkOrderPriority, WorkOrderStatus, WorkOrdersTable } from '../../db/types';

export type WorkOrderRow = Selectable<WorkOrdersTable>;
export type DbExecutor = Kysely<Database> | Transaction<Database>;

export interface ListFilters {
  status?: WorkOrderStatus;
  priority?: WorkOrderPriority;
  page: number;
  limit: number;
}

export async function insertWorkOrder(
  input: {
    title: string;
    description: string;
    priority: WorkOrderPriority;
    ownerId: string | null;
  },
  executor: DbExecutor = db,
): Promise<WorkOrderRow> {
  return executor
    .insertInto('work_orders')
    .values({
      title: input.title,
      description: input.description,
      priority: input.priority,
      owner_id: input.ownerId,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function findWorkOrderById(
  id: string,
  executor: DbExecutor = db,
): Promise<WorkOrderRow | undefined> {
  return executor.selectFrom('work_orders').selectAll().where('id', '=', id).executeTakeFirst();
}

export async function findWorkOrderByIdForUpdate(
  id: string,
  executor: Transaction<Database>,
): Promise<WorkOrderRow | undefined> {
  return executor
    .selectFrom('work_orders')
    .selectAll()
    .where('id', '=', id)
    .forUpdate()
    .executeTakeFirst();
}

export async function listWorkOrders(
  filters: ListFilters,
  executor: DbExecutor = db,
): Promise<{ rows: WorkOrderRow[]; total: number }> {
  let base = executor.selectFrom('work_orders');

  if (filters.status) {
    base = base.where('status', '=', filters.status);
  }

  if (filters.priority) {
    base = base.where('priority', '=', filters.priority);
  }

  const totalRow = await base
    .select(({ fn }) => fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();

  const rows = await base
    .selectAll()
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
    .limit(filters.limit)
    .offset((filters.page - 1) * filters.limit)
    .execute();

  return { rows, total: Number(totalRow.count) };
}

export async function updateWorkOrderStatus(
  id: string,
  status: WorkOrderStatus,
  updatedAt: Date,
  executor: DbExecutor,
): Promise<WorkOrderRow> {
  return executor
    .updateTable('work_orders')
    .set({ status, updated_at: updatedAt })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function updateWorkOrderOwner(
  id: string,
  ownerId: string | null,
  updatedAt: Date,
  executor: DbExecutor = db,
): Promise<WorkOrderRow> {
  return executor
    .updateTable('work_orders')
    .set({ owner_id: ownerId, updated_at: updatedAt })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function insertStatusHistory(
  input: {
    workOrderId: string;
    fromStatus: WorkOrderStatus;
    toStatus: WorkOrderStatus;
  },
  executor: DbExecutor,
): Promise<void> {
  await executor
    .insertInto('work_order_status_history')
    .values({
      work_order_id: input.workOrderId,
      from_status: input.fromStatus,
      to_status: input.toStatus,
    })
    .execute();
}
