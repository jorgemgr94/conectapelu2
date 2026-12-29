import { z } from 'zod';
import { petStatuses } from '@/lib/pets';
import { optionalText } from './fields';

const today = () => new Date().toISOString().slice(0, 10);

/** Status, archive and organization are not editable here; each has its own rules. */
export const petSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  species: z.enum(['dog', 'cat']),
  breed: optionalText(100),
  birthDate: z
    .union([z.literal(''), z.iso.date()])
    .nullish()
    .transform((value) => value || null)
    .refine(
      (value) => value === null || (value >= '1990-01-01' && value <= today()),
      'invalid_date',
    ),
  sex: z.enum(['male', 'female', 'unknown']),
  size: z.enum(['small', 'medium', 'large', 'extra_large']),
  color: optionalText(50),
  description: optionalText(5000),
  temperament: optionalText(255),
  origin: z.enum(['rescue', 'surrender', 'transfer', 'born_in_care']),
  cityId: optionalText(100),
});

export const petStatusSchema = z.enum(petStatuses);
