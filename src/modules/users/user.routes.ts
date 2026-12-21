import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { createUserHandler } from './user.controller';
import { createUserBodySchema } from './user.schemas';

export const userRouter = Router();

userRouter.post('/', validate({ body: createUserBodySchema }), createUserHandler);
