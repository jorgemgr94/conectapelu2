import { useTranslations } from 'next-intl';
import { Notice } from '@/components/ui/notice';
import type { Organization } from '@/db/schema';

/** Without it, a pet "up for adoption" that nobody can see looks like a lack of interest. */
export function PendingNotice({ status }: Pick<Organization, 'status'>) {
  const t = useTranslations('OrgDashboard');
  return status === 'pending' ? <Notice>{t('pending')}</Notice> : null;
}
