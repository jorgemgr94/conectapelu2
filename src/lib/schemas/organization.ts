import { z } from 'zod';
import { optionalHttpsUrl, optionalText } from './fields';

export const organizationSchema = z.strictObject({
  name: z.string().trim().min(1).max(255),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'invalid_slug'),
  description: optionalText(5000),
  logo: optionalHttpsUrl,
});

/** `pending` is only the initial state; administrators choose between the other two. */
export const organizationStatusSchema = z.enum(['active', 'suspended']);
