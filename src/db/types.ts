import type { ColumnType, Generated } from 'kysely';

export const WORK_ORDER_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export const WORK_ORDER_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'CANCELLED',
] as const;

export type WorkOrderPriority = (typeof WORK_ORDER_PRIORITIES)[number];
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;

export interface UsersTable {
  id: Generated<string>;
  name: string;
  email: string;
  created_at: Generated<Date>;
}

export interface WorkOrdersTable {
  id: Generated<string>;
  title: string;
  description: string;
  priority: WorkOrderPriority;
  status: Generated<WorkOrderStatus>;
  owner_id: string | null;
  created_at: Generated<Date>;
  updated_at: Timestamp;
}

export interface WorkOrderStatusHistoryTable {
  id: Generated<string>;
  work_order_id: string;
  from_status: WorkOrderStatus;
  to_status: WorkOrderStatus;
  changed_at: Generated<Date>;
}

export interface Database {
  users: UsersTable;
  work_orders: WorkOrdersTable;
  work_order_status_history: WorkOrderStatusHistoryTable;
}
