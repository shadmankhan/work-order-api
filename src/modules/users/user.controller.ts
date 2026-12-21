import type { Request, Response } from 'express';
import { getValidated } from '../../middleware/validate';
import { createUser } from './user.service';
import type { CreateUserBody } from './user.schemas';

export async function createUserHandler(_req: Request, res: Response): Promise<void> {
  const { body } = getValidated<{ body: CreateUserBody }>(res);
  const user = await createUser(body);
  res.status(201).json({ data: user });
}
