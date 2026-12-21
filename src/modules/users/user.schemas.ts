import { z } from 'zod';

export const createUserBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required'),
    email: z.string().trim().min(1, 'Email is required'),
  })
  .strict();

export type CreateUserBody = z.infer<typeof createUserBodySchema>;

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}
