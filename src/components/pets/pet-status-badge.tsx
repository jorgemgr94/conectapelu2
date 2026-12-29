import { useTranslations } from 'next-intl';
import type { PetStatus } from '@/lib/pets';

const styles: Record<PetStatus, string> = {
  submitted: 'bg-neutral-100 text-neutral-700',
  in_review: 'bg-warning-light text-warning-dark',
  active: 'bg-success-light text-success-dark',
  reserved: 'bg-info-light text-neutral-800',
  adopted: 'bg-primary-light text-primary-brand',
  returned: 'bg-warning-light text-warning-dark',
  deceased: 'bg-neutral-200 text-neutral-800',
};

export function PetStatusBadge({ status }: { status: PetStatus }) {
  const t = useTranslations('PetStatus');
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {t(status)}
    </span>
  );
}
