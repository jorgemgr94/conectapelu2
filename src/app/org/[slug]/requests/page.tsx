import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { RequestStatusBadge } from '@/components/adoptions/request-status-badge';
import { PendingNotice } from '@/components/organizations/pending-notice';
import { PetPhoto } from '@/components/pets/pet-photo';
import { EmptyState } from '@/components/ui/empty-state';
import { ClearFilters, FilterBar } from '@/components/ui/filter-bar';
import { Pagination } from '@/components/ui/pagination';
import { adoptionRequestStatuses } from '@/lib/adoption-requests';
import { oneOf, pageParam, textParam } from '@/lib/search-params';
import { requireOrganizationPage } from '@/server/organization-access';
import {
  countOrganizationRequests,
  listOrganizationRequests,
} from '@/server/queries/adoption-requests';

export default async function OrgRequestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ search?: string; status?: string; page?: string }>;
}) {
  const { slug } = await params;
  const { organization } = await requireOrganizationPage(slug, 'reviewer');
  const query = await searchParams;
  const search = textParam(query.search);
  const status = oneOf(query.status, [...adoptionRequestStatuses]);

  const [t, statusT, format, { data: requests, pagination }, counts] = await Promise.all([
    getTranslations('OrgRequests'),
    getTranslations('RequestStatus'),
    getFormatter(),
    listOrganizationRequests(slug, {
      page: pageParam(query.page),
      limit: 20,
      filters: { search, status },
    }),
    countOrganizationRequests(slug),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
        <p className="text-sm text-neutral-600">{t('subtitle')}</p>
      </div>

      <PendingNotice status={organization.status} />

      <FilterBar
        search={search}
        searchLabel={t('searchLabel')}
        selects={[
          {
            name: 'status',
            label: t('status'),
            value: status,
            options: [
              { value: '', label: t('allStatuses'), count: counts.all },
              ...adoptionRequestStatuses.map((value) => ({
                value,
                label: statusT(value),
                count: counts.byStatus[value] ?? 0,
              })),
            ],
          },
        ]}
      />

      {requests.length === 0 ? (
        <EmptyState icon={<ClipboardList />} title={t(search || status ? 'emptyFilter' : 'empty')}>
          {search || status ? (
            <ClearFilters href={`/org/${slug}/requests`} />
          ) : (
            <p className="max-w-md text-sm text-neutral-600">{t('emptyHelp')}</p>
          )}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-neutral-100 rounded-xl border bg-white">
          {requests.map((request) => (
            <li key={request.id} className="flex items-center gap-4 p-4">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                <PetPhoto src={request.petImage} alt="" />
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/org/${slug}/requests/${request.id}`}
                  className="block truncate font-semibold text-neutral-900 hover:underline"
                >
                  {t('from', {
                    person: `${request.firstName} ${request.lastName}`,
                    pet: request.petName,
                  })}
                </Link>
                <p className="text-sm text-neutral-600">
                  {format.dateTime(new Date(request.createdAt), { dateStyle: 'medium' })}
                </p>
              </div>
              <RequestStatusBadge status={request.status} />
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
