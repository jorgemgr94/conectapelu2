import { ClipboardList, HandHeart, Heart, PawPrint } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/ui/stat-card';
import { requirePageActor } from '@/server/page-access';
import { summarizeAccount } from '@/server/queries/account';

export default async function UserDashboardPage() {
  const actor = await requirePageActor('/user');
  const [t, summary] = await Promise.all([getTranslations('UserDashboard'), summarizeAccount()]);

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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t('openRequests')}
          value={summary.openRequests}
          icon={<ClipboardList />}
          href="/user/requests"
        />
        <StatCard
          label={t('favorites')}
          value={summary.favorites}
          icon={<Heart />}
          href="/user/favorites"
        />
        <StatCard
          label={t('sponsorships')}
          value={summary.sponsorships}
          icon={<HandHeart />}
          href="/user/sponsorships"
        />
      </div>
    </div>
  );
}
