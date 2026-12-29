import { z } from 'zod';

export const adoptionHomes = ['house', 'apartment', 'other'] as const;

export const adoptionRequestSchema = z.strictObject({
  phone: z
    .string()
    .trim()
    .min(8)
    .max(20)
    .regex(/^[+\d\s()-]+$/),
  home: z.enum(adoptionHomes),
  hasOtherPets: z.boolean(),
  message: z.string().trim().min(20).max(2000),
});
