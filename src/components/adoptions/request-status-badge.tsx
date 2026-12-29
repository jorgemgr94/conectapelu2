import { useTranslations } from 'next-intl';
import type { AdoptionRequestStatus } from '@/lib/adoption-requests';

const styles: Record<AdoptionRequestStatus, string> = {
  submitted: 'bg-info-light text-neutral-800',
  in_review: 'bg-warning-light text-warning-dark',
  approved: 'bg-success-light text-success-dark',
  rejected: 'bg-neutral-200 text-neutral-800',
  withdrawn: 'bg-neutral-100 text-neutral-700',
  completed: 'bg-primary-light text-primary-brand',
};

export function RequestStatusBadge({ status }: { status: AdoptionRequestStatus }) {
  const t = useTranslations('RequestStatus');
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {t(status)}
    </span>
  );
}
