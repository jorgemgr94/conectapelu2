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
      <div className="rounded-xl border bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-neutral-900">
          {t('greeting', { name: actor.firstName })}
        </h1>
        <p className="mt-1 text-neutral-600">{t('welcome')}</p>
        <Button asChild className="mt-5">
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
