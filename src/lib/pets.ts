import type { petsTable } from '@/db/schema';

type PetRow = typeof petsTable.$inferSelect;

export type PetSpecies = PetRow['species'];
export type PetSex = PetRow['sex'];
export type PetSize = PetRow['size'];
export type PetStatus = PetRow['status'];

export interface PetFilters {
  species?: PetSpecies;
  sex?: PetSex;
  size?: PetSize;
  cityId?: string;
  search?: string;
}

export interface PetAge {
  count: number;
  unit: 'month' | 'year';
}

export const petStatuses = [
  'submitted',
  'in_review',
  'active',
  'reserved',
  'adopted',
  'returned',
  'deceased',
] as const satisfies readonly PetStatus[];

/** Age in completed months or years. The day of birth has no time or time zone. */
export function getPetAge(birthDate: string | null, now = new Date()): PetAge | null {
  if (!birthDate) return null;
  const [year, month, day] = birthDate.slice(0, 10).split('-').map(Number);
  const months =
    (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month) - (now.getDate() < day ? 1 : 0);

  if (months < 12) return { count: Math.max(0, months), unit: 'month' };
  return { count: Math.floor(months / 12), unit: 'year' };
}
