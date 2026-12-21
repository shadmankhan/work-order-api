import type { Request, Response } from 'express';
import { getValidated } from '../../middleware/validate';
import {
  changeWorkOrderOwner,
  changeWorkOrderStatus,
  createWorkOrder,
  getWorkOrder,
  listWorkOrdersPage,
} from './work-order.service';
import type {
  CreateWorkOrderBody,
  ListWorkOrdersQuery,
  UpdateOwnerBody,
  UpdateStatusBody,
  WorkOrderIdParams,
} from './work-order.schemas';

export async function createWorkOrderHandler(_req: Request, res: Response): Promise<void> {
  const { body } = getValidated<{ body: CreateWorkOrderBody }>(res);
  const workOrder = await createWorkOrder(body);
  res.status(201).json({ data: workOrder });
}

export async function listWorkOrdersHandler(_req: Request, res: Response): Promise<void> {
  const { query } = getValidated<{ query: ListWorkOrdersQuery }>(res);
  const result = await listWorkOrdersPage(query);
  res.status(200).json(result);
}

export async function getWorkOrderHandler(_req: Request, res: Response): Promise<void> {
  const { params } = getValidated<{ params: WorkOrderIdParams }>(res);
  const workOrder = await getWorkOrder(params.id);
  res.status(200).json({ data: workOrder });
}

export async function updateStatusHandler(_req: Request, res: Response): Promise<void> {
  const { params, body } = getValidated<{
    params: WorkOrderIdParams;
    body: UpdateStatusBody;
  }>(res);
  const workOrder = await changeWorkOrderStatus(params.id, body);
  res.status(200).json({ data: workOrder });
}

export async function updateOwnerHandler(_req: Request, res: Response): Promise<void> {
  const { params, body } = getValidated<{
    params: WorkOrderIdParams;
    body: UpdateOwnerBody;
  }>(res);
  const workOrder = await changeWorkOrderOwner(params.id, body);
  res.status(200).json({ data: workOrder });
}
