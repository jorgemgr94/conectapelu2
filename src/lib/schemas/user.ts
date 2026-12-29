import { z } from 'zod';
import { optionalText } from './fields';

const profile = {
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  phone: optionalText(20),
  address: optionalText(500),
};

// Organization roles belong to the membership, so an account is either regular or an administrator.
const access = {
  role: z.enum(['user', 'app_admin']),
  status: z.enum(['active', 'inactive']),
};

export const createUserSchema = z.strictObject({
  email: z.email().trim().toLowerCase().max(255),
  password: z.string().min(8).max(72),
  ...profile,
  ...access,
});

/** Omitted fields keep their value. Email, id and audit columns are never editable here. */
export const updateUserSchema = z
  .strictObject({ ...profile, ...access, avatar: optionalText(2048) })
  .partial();
