import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

/** The same answer for every reason: the public may not know why a pet is hidden. */
export function PetUnavailable() {
  const t = useTranslations('PetUnavailable');
  return (
    <div className="max-w-2xl space-y-2">
      <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
      <p className="text-sm text-neutral-600">{t('description')}</p>
      <Button asChild className="mt-3">
        <Link href="/pets">{t('explore')}</Link>
      </Button>
    </div>
  );
}
