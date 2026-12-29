import { useTranslations } from 'next-intl';
import type { Organization } from '@/db/schema';

const styles = {
  active: 'bg-success-light text-success-dark',
  pending: 'bg-warning-light text-warning-dark',
  suspended: 'bg-error-light text-error-dark',
};

export function OrganizationStatusBadge({ status }: { status: Organization['status'] }) {
  const t = useTranslations('Organizations');
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {t(status)}
    </span>
  );
}
