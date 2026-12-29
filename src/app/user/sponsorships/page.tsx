import { HandHeart } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { cancelSponsorship } from '@/app/actions/sponsorships';
import { PetPhoto } from '@/components/pets/pet-photo';
import {
  NoChargeNotice,
  SponsorshipStatusBadge,
} from '@/components/sponsorships/sponsorship-status';
import { ActionButton } from '@/components/ui/action-button';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { formatPesos } from '@/lib/money';
import { pageParam } from '@/lib/search-params';
import { requirePageActor } from '@/server/page-access';
import { listOwnSponsorships } from '@/server/queries/sponsorships';

export default async function SponsorshipsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePageActor('/user/sponsorships');
  const { page } = await searchParams;
  const [t, format, { data: sponsorships, pagination }] = await Promise.all([
    getTranslations('Sponsorship'),
    getFormatter(),
    listOwnSponsorships({ page: pageParam(page), limit: 10 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('ownTitle')}</h1>
        <p className="text-sm text-neutral-600">{t('ownSubtitle')}</p>
      </div>

      {sponsorships.length === 0 ? (
        <EmptyState icon={<HandHeart />} title={t('ownEmpty')}>
          <Button asChild>
            <Link href="/pets">{t('explore')}</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <NoChargeNotice>{t('noChargeYet')}</NoChargeNotice>
          <ul className="space-y-4">
            {sponsorships.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-neutral-200/50 bg-white p-4"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                  <PetPhoto src={item.petImage} alt="" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-neutral-900">{item.petName}</h2>
                    <SponsorshipStatusBadge status={item.status} />
                  </div>
                  <p className="text-sm text-neutral-600">
                    {item.organizationName} ·{' '}
                    {format.dateTime(new Date(item.createdAt), { dateStyle: 'medium' })}
                  </p>
                  <p className="mt-1 font-medium text-neutral-900">
                    {t('perMonth', { amount: formatPesos(format, item.monthlyAmount) })}
                  </p>
                </div>
                {item.status === 'active' && (
                  <ActionButton
                    action={cancelSponsorship.bind(null, item.id)}
                    label={t('cancel')}
                    success={t('cancelled')}
                    confirm={{
                      title: t('confirmTitle', { name: item.petName }),
                      description: t('confirmDescription'),
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
