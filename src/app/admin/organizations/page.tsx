import { Building2, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { OrganizationsGrid } from '@/components/admin/organizations-grid';
import { Button } from '@/components/ui/button';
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
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-brand shadow-brand">
            <Building2 className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
            <p className="text-sm text-neutral-500">
              {t('subtitle')}
              <span className="ml-2 text-neutral-400">
                {t('total', { count: result.pagination.total })}
              </span>
            </p>
          </div>
        </div>
        <Button asChild className="bg-gradient-brand text-white shadow-brand hover:opacity-90">
          <Link href="/admin/organizations/new">
            <Plus className="mr-2 h-4 w-4" />
            {t('add')}
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-neutral-200/50 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 xl:flex-row xl:items-center">
          <form className="flex w-full gap-2 xl:max-w-lg">
            {status && <input type="hidden" name="status" value={status} />}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                name="search"
                defaultValue={search}
                aria-label={t('searchPlaceholder')}
                placeholder={t('searchPlaceholder')}
                className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-500 focus:border-primary-highlight focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary-highlight/10"
              />
            </div>
            <select
              name="sort"
              defaultValue={sort}
              aria-label={t('sort')}
              className="h-10 rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900"
            >
              <option value="newest">{t('sortNewest')}</option>
              <option value="oldest">{t('sortOldest')}</option>
              <option value="name">{t('sortName')}</option>
            </select>
            <Button type="submit" variant="outline" className="h-10">
              {t('apply')}
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: '', label: t('all'), count: statusCounts.all },
              { value: 'active', label: t('activePlural'), count: statusCounts.active },
              { value: 'pending', label: t('pendingPlural'), count: statusCounts.pending },
              { value: 'suspended', label: t('suspendedPlural'), count: statusCounts.suspended },
            ].map((option) => {
              // Build URL preserving search param
              const params = new URLSearchParams();
              if (search) params.set('search', search);
              if (option.value) params.set('status', option.value);
              if (sort !== 'newest') params.set('sort', sort);
              const queryString = params.toString();
              const href = `/admin/organizations${queryString ? `?${queryString}` : ''}`;

              return (
                <Link
                  key={option.value}
                  href={href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    status === option.value || (!status && option.value === '')
                      ? 'bg-primary-light text-primary-brand'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  {option.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs ${
                      status === option.value || (!status && option.value === '')
                        ? 'bg-primary-brand text-white'
                        : 'bg-neutral-200 text-neutral-600'
                    }`}
                  >
                    {option.count}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <OrganizationsGrid data={result} hasFilters={!!(search || status)} />
    </div>
  );
}
