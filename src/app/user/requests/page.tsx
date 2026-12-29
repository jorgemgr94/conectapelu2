import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { withdrawAdoptionRequest } from '@/app/actions/adoption-requests';
import { RequestStatusBadge } from '@/components/adoptions/request-status-badge';
import { PetPhoto } from '@/components/pets/pet-photo';
import { ActionButton } from '@/components/ui/action-button';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { isOpenRequest } from '@/lib/adoption-requests';
import { pageParam } from '@/lib/search-params';
import { requirePageActor } from '@/server/page-access';
import { listOwnRequests } from '@/server/queries/adoption-requests';

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePageActor('/user/requests');
  const { page } = await searchParams;
  const [t, statusT, format, { data: requests, pagination }] = await Promise.all([
    getTranslations('OwnRequests'),
    getTranslations('RequestStatus'),
    getFormatter(),
    listOwnRequests({ page: pageParam(page), limit: 10 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
        <p className="text-sm text-neutral-600">{t('subtitle')}</p>
      </div>

      {requests.length === 0 ? (
        <EmptyState icon={<ClipboardList />} title={t('empty')}>
          <Button asChild>
            <Link href="/pets">{t('explore')}</Link>
          </Button>
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {requests.map((request) => (
            <li
              key={request.id}
              className="flex flex-wrap items-center gap-4 rounded-2xl border border-neutral-200/50 bg-white p-4"
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                <PetPhoto src={request.petImage} alt="" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-neutral-900">{request.petName}</h2>
                  <RequestStatusBadge status={request.status} />
                </div>
                <p className="text-sm text-neutral-600">
                  {request.organizationName} ·{' '}
                  {format.dateTime(new Date(request.createdAt), { dateStyle: 'medium' })}
                </p>
                <p className="mt-1 text-sm text-neutral-700">{statusT(`help.${request.status}`)}</p>
              </div>
              {isOpenRequest(request.status) && (
                <ActionButton
                  action={withdrawAdoptionRequest.bind(null, request.id)}
                  label={t('withdraw')}
                  success={t('withdrawn')}
                  confirm={{
                    title: t('confirmTitle', { name: request.petName }),
                    description: t('confirmDescription'),
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
