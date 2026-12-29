import type { AdoptionRequest } from '@/db/schema';

export type AdoptionRequestStatus = AdoptionRequest['status'];

export const adoptionRequestStatuses = [
  'submitted',
  'in_review',
  'approved',
  'rejected',
  'withdrawn',
  'completed',
] as const satisfies readonly AdoptionRequestStatus[];

/** Someone is still waiting for an answer or for the pet. A person has at most one per pet. */
export const openRequestStatuses = [
  'submitted',
  'in_review',
  'approved',
] as const satisfies readonly AdoptionRequestStatus[];

export const isOpenRequest = (status: AdoptionRequestStatus) =>
  (openRequestStatuses as readonly AdoptionRequestStatus[]).includes(status);

type ReviewStatus = Exclude<AdoptionRequestStatus, 'submitted' | 'withdrawn'>;

/** What a reviewer can do next. Only the person can withdraw. */
export const nextRequestStatuses: Record<AdoptionRequestStatus, readonly ReviewStatus[]> = {
  submitted: ['in_review', 'approved', 'rejected'],
  in_review: ['approved', 'rejected'],
  approved: ['completed', 'rejected'],
  rejected: [],
  withdrawn: [],
  completed: [],
};
