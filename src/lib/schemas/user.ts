import { z } from 'zod';
import { optionalText } from './fields';

const names = {
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
};

const credentials = {
  email: z.email().trim().toLowerCase().max(255),
  password: z.string().min(8).max(72),
};

const profile = {
  ...names,
  phone: optionalText(20),
  address: optionalText(500),
};

// Organization roles belong to the membership, so an account is either regular or an administrator.
const access = {
  role: z.enum(['user', 'app_admin']),
  status: z.enum(['active', 'inactive']),
};

export const createUserSchema = z.strictObject({
  ...credentials,
  ...profile,
  ...access,
});

/** Omitted fields keep their value. Email, id and audit columns are never editable here. */
export const updateUserSchema = z.strictObject({ ...profile, ...access }).partial();

export const signUpSchema = z.strictObject({ ...names, ...credentials });

/** Not strict: Supabase adds its own keys next to the names. Unknown keys are dropped. */
export const signUpProfileSchema = z.object(names);
