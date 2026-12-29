import { Plus } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { OrganizationsGrid } from '@/components/admin/organizations-grid';
import { Button } from '@/components/ui/button';
import { FilterBar } from '@/components/ui/filter-bar';
import { organizationSorts } from '@/lib/organization-sort';
import { oneOf, pageParam, textParam } from '@/lib/search-params';
import { requireAdminPage } from '@/server/page-access';
import { countOrganizationsByStatus, listOrganizations } from '@/server/queries/organizations';

const ITEMS_PER_PAGE = 12;

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; status?: string; sort?: string; page?: string }>;
}) {
  await requireAdminPage();
  const t = await getTranslations('Organizations');
  const params = await searchParams;
  const search = textParam(params.search);
  const status = oneOf(params.status, ['active', 'pending', 'suspended']);
  const sort = oneOf(params.sort, organizationSorts) ?? 'newest';

  const [result, statusCounts] = await Promise.all([
    listOrganizations({
      page: pageParam(params.page),
      limit: ITEMS_PER_PAGE,
      filters: { search, status, sort },
    }),
    countOrganizationsByStatus({ search }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
          <p className="text-sm text-neutral-600">
            {t('subtitle')}. {t('total', { count: result.pagination.total })}
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/organizations/new">
            <Plus /> {t('add')}
          </Link>
        </Button>
      </div>

      <FilterBar
        search={search}
        searchLabel={t('searchPlaceholder')}
        selects={[
          {
            name: 'status',
            label: t('status'),
            value: status,
            options: [
              { value: '', label: t('all'), count: statusCounts.all },
              { value: 'active', label: t('activePlural'), count: statusCounts.active },
              { value: 'pending', label: t('pendingPlural'), count: statusCounts.pending },
              { value: 'suspended', label: t('suspendedPlural'), count: statusCounts.suspended },
            ],
          },
          {
            name: 'sort',
            label: t('sort'),
            value: sort,
            options: [
              { value: 'newest', label: t('sortNewest') },
              { value: 'oldest', label: t('sortOldest') },
              { value: 'name', label: t('sortName') },
            ],
          },
        ]}
      />

      <OrganizationsGrid data={result} hasFilters={!!(search || status)} />
    </div>
  );
}
