import { PawPrint, Plus } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PendingNotice } from '@/components/organizations/pending-notice';
import { PetPhoto } from '@/components/pets/pet-photo';
import { PetStatusBadge } from '@/components/pets/pet-status-badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ClearFilters, FilterBar } from '@/components/ui/filter-bar';
import { Pagination } from '@/components/ui/pagination';
import { hasRole } from '@/lib/organization-roles';
import { petLabels } from '@/lib/pet-labels';
import { petStatuses } from '@/lib/pets';
import { oneOf, pageParam, textParam } from '@/lib/search-params';
import { requireOrganizationPage } from '@/server/organization-access';
import { countOrganizationPets, listOrganizationPets } from '@/server/queries/organization-pets';

const ITEMS_PER_PAGE = 12;
const emptyHelp = {
  empty: 'adjustFilters',
  allArchived: 'allArchivedHelp',
  none: 'noneHelp',
} as const;

export default async function OrgPetsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ search?: string; status?: string; page?: string }>;
}) {
  const { slug } = await params;
  const { organization, role } = await requireOrganizationPage(slug);
  const query = await searchParams;
  const search = textParam(query.search);
  const status = oneOf(query.status, [...petStatuses, 'archived']);
  const archived = status === 'archived';

  const [common, t, statusT, { data: pets, pagination }, counts] = await Promise.all([
    getTranslations('Common'),
    getTranslations('OrgPets'),
    getTranslations('PetStatus'),
    listOrganizationPets(slug, {
      page: pageParam(query.page),
      limit: ITEMS_PER_PAGE,
      filters: { search, archived, status: archived ? undefined : status },
    }),
    countOrganizationPets(slug),
  ]);
  const labels = petLabels(common);
  // An archived pet was registered, so "none yet" would be false.
  const empty = search || status ? 'empty' : counts.archived > 0 ? 'allArchived' : 'none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
          <p className="text-sm text-neutral-600">{t('subtitle')}</p>
        </div>
        {hasRole(role, 'reviewer') && (
          <Button asChild>
            <Link href={`/org/${slug}/pets/new`}>
              <Plus /> {t('add')}
            </Link>
          </Button>
        )}
      </div>

      <PendingNotice status={organization.status} />

      <FilterBar
        search={search}
        searchLabel={t('searchPlaceholder')}
        selects={[
          {
            name: 'status',
            label: t('status'),
            value: status,
            options: [
              { value: '', label: t('allStatuses'), count: counts.all },
              ...petStatuses.map((value) => ({
                value,
                label: statusT(value),
                count: counts.byStatus[value] ?? 0,
              })),
              { value: 'archived', label: t('archived'), count: counts.archived },
            ],
          },
        ]}
      />

      {pets.length === 0 ? (
        <EmptyState icon={<PawPrint />} title={t(empty)}>
          <p className="max-w-md text-sm text-neutral-600">{t(emptyHelp[empty])}</p>
          {empty === 'empty' && <ClearFilters href={`/org/${slug}/pets`} />}
          {empty === 'allArchived' && (
            <Button asChild variant="outline">
              <Link href={`/org/${slug}/pets?status=archived`}>{t('viewArchived')}</Link>
            </Button>
          )}
        </EmptyState>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {pets.map((pet) => (
            <li key={pet.id} className="min-w-0 overflow-hidden rounded-xl border bg-white">
              <div className="relative aspect-[4/3]">
                <PetPhoto src={pet.image} alt={pet.name} />
              </div>
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold text-neutral-900">
                    <Link href={`/org/${slug}/pets/${pet.id}`} className="hover:underline">
                      {pet.name}
                    </Link>
                  </h2>
                  <p className="text-sm text-neutral-600">
                    {labels.species(pet.species)} · {labels.breed(pet.breed)} ·{' '}
                    {labels.age(pet.birthDate)}
                  </p>
                </div>
                <PetStatusBadge status={pet.status} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
