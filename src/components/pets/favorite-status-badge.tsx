import { useTranslations } from 'next-intl';
import type { FavoriteStatus } from '@/server/queries/favorites';

const styles: Record<FavoriteStatus, string> = {
  available: 'bg-success-light text-success-dark',
  in_process: 'bg-info-light text-neutral-800',
  adopted: 'bg-primary-light text-primary-brand',
  unavailable: 'bg-neutral-100 text-neutral-700',
};

export function FavoriteStatusBadge({ status }: { status: FavoriteStatus }) {
  const t = useTranslations('FavoriteStatus');
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {t(status)}
    </span>
  );
}
