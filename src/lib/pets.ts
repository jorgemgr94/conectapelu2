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
  status?: PetStatus;
  cityId?: string;
  organizationId?: string;
  search?: string;
}

export interface PetAge {
  count: number;
  unit: 'month' | 'year';
}

// Helper to calculate age parts from birthDate. Presentation belongs to the i18n layer.
export function getPetAge(birthDate: Date | string | null | undefined): PetAge | null {
  if (!birthDate) return null;
  const date = typeof birthDate === 'string' ? new Date(birthDate) : birthDate;
  const now = new Date();
  const years = now.getFullYear() - date.getFullYear();
  const months = now.getMonth() - date.getMonth();

  if (years === 0) {
    return { count: Math.max(1, months), unit: 'month' };
  }
  return { count: years, unit: 'year' };
}
