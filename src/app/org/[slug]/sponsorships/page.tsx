import { HandHeart } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { PendingNotice } from '@/components/organizations/pending-notice';
import { PetPhoto } from '@/components/pets/pet-photo';
import {
  NoChargeNotice,
  SponsorshipStatusBadge,
} from '@/components/sponsorships/sponsorship-status';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { formatPesos } from '@/lib/money';
import { pageParam } from '@/lib/search-params';
import { requireOrganizationPage } from '@/server/organization-access';
import { listOrganizationSponsorships, summarizeSponsorships } from '@/server/queries/sponsorships';

export default async function OrgSponsorshipsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { organization } = await requireOrganizationPage(slug, 'reviewer');
  const { page } = await searchParams;
  const [t, format, { data: sponsorships, pagination }, summary] = await Promise.all([
    getTranslations('Sponsorship'),
    getFormatter(),
    listOrganizationSponsorships(slug, { page: pageParam(page), limit: 20 }),
    summarizeSponsorships(slug),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('orgTitle')}</h1>
        <p className="text-sm text-neutral-600">
          {t('orgSummary', {
            count: summary.count,
            amount: formatPesos(format, summary.monthlyTotal),
          })}
        </p>
      </div>

      <PendingNotice status={organization.status} />

      <NoChargeNotice>{t('orgNoCharge')}</NoChargeNotice>

      {sponsorships.length === 0 ? (
        <EmptyState icon={<HandHeart />} title={t('orgEmpty')}>
          <p className="max-w-md text-sm text-neutral-600">{t('orgEmptyHelp')}</p>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-neutral-100 rounded-xl border bg-white">
          {sponsorships.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                <PetPhoto src={item.petImage} alt="" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold text-neutral-900">
                  {item.firstName} {item.lastName} · {item.petName}
                </h2>
                <a
                  href={`mailto:${item.email}`}
                  className="block truncate text-sm text-primary-brand underline"
                >
                  {item.email}
                </a>
                <p className="text-sm text-neutral-600">
                  {t('perMonth', { amount: formatPesos(format, item.monthlyAmount) })} ·{' '}
                  {format.dateTime(new Date(item.createdAt), { dateStyle: 'medium' })}
                </p>
              </div>
              <SponsorshipStatusBadge status={item.status} />
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
