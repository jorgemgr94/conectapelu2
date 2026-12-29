import type { PetStatus } from './pets';

const transitions: Record<PetStatus, readonly PetStatus[]> = {
  submitted: ['in_review', 'deceased'],
  in_review: ['submitted', 'active', 'deceased'],
  active: ['in_review', 'reserved', 'adopted', 'deceased'],
  reserved: ['active', 'adopted', 'deceased'],
  adopted: ['returned', 'deceased'],
  returned: ['in_review', 'active', 'deceased'],
  deceased: [],
};

/** Statuses a person can choose next. Only a platform administrator can correct `deceased`. */
export function nextPetStatuses(
  from: PetStatus,
  { isAppAdmin }: { isAppAdmin: boolean },
): readonly PetStatus[] {
  return from === 'deceased' && isAppAdmin ? ['in_review'] : transitions[from];
}
