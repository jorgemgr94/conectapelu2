import { PawPrint } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { requirePageActor } from '@/server/page-access';

export default async function UserDashboardPage() {
  const actor = await requirePageActor('/user');
  const t = await getTranslations('UserDashboard');

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-brand p-6 text-white sm:p-8">
        <h1 className="text-3xl font-bold">{t('greeting', { name: actor.firstName })}</h1>
        <p className="mt-2">{t('welcome')}</p>
        <Button asChild variant="secondary" className="mt-6">
          <Link href="/pets">
            <PawPrint /> {t('explore')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
