import { Mail, Pencil, Plus, Users } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { FilterBar } from '@/components/ui/filter-bar';
import { Pagination } from '@/components/ui/pagination';
import { oneOf, pageParam, textParam } from '@/lib/search-params';
import { getUserDisplayName, getUserInitials } from '@/lib/utils';
import { requireAdminPage } from '@/server/page-access';
import { countUsers, listUsers } from '@/server/queries/users';

const ITEMS_PER_PAGE = 12;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; role?: string; status?: string; page?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const search = textParam(params.search);
  const role = oneOf(params.role, ['app_admin', 'user']);
  const status = oneOf(params.status, ['active', 'inactive']);

  const [format, t, { data: users, pagination }, counts] = await Promise.all([
    getFormatter(),
    getTranslations('Users'),
    listUsers({
      page: pageParam(params.page),
      limit: ITEMS_PER_PAGE,
      filters: { search, role, status },
    }),
    countUsers({ search }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">{t('title')}</h1>
          <p className="text-sm text-neutral-600">
            {t('subtitle')} {t('total', { count: pagination.total })}
          </p>
        </div>
        <Button asChild className="bg-gradient-brand text-white hover:opacity-90">
          <Link href="/admin/users/new">
            <Plus /> {t('new')}
          </Link>
        </Button>
      </div>

      <FilterBar
        search={search}
        searchLabel={t('searchPlaceholder')}
        selects={[
          {
            name: 'role',
            label: t('role'),
            value: role,
            options: [
              { value: '', label: t('allRoles'), count: counts.all },
              { value: 'app_admin', label: t('administrators'), count: counts.appAdmins },
              { value: 'user', label: t('users'), count: counts.all - counts.appAdmins },
            ],
          },
          {
            name: 'status',
            label: t('status'),
            value: status,
            options: [
              { value: '', label: t('allStatuses'), count: counts.all },
              { value: 'active', label: t('active'), count: counts.active },
              { value: 'inactive', label: t('inactive'), count: counts.inactive },
            ],
          },
        ]}
      />

      {users.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-neutral-200 py-16 text-center">
          <Users className="h-10 w-10 text-neutral-400" />
          <h2 className="mt-4 text-lg font-semibold text-neutral-900">{t('empty')}</h2>
          <p className="mt-1 text-sm text-neutral-600">
            {search || role || status ? t('adjustFilters') : t('noneCreated')}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {users.map((user) => (
            <li
              key={user.id}
              className="min-w-0 rounded-2xl border border-neutral-200/50 bg-white p-5"
            >
              <div className="flex items-start gap-4">
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-brand text-lg font-bold text-white">
                  {user.avatar ? (
                    <Image src={user.avatar} alt="" fill className="object-cover" unoptimized />
                  ) : (
                    <span aria-hidden="true">{getUserInitials(user)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-neutral-900">
                    {getUserDisplayName(user)}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-600">
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
                <Button variant="ghost" size="icon" asChild>
                  <Link
                    href={`/admin/users/${user.id}/edit`}
                    aria-label={t('editName', { name: getUserDisplayName(user) })}
                  >
                    <Pencil />
                  </Link>
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-4 text-xs">
                <span className="rounded-full bg-primary-light px-2.5 py-1 font-medium text-primary-brand">
                  {t(user.role === 'app_admin' ? 'administratorRole' : 'userRole')}
                </span>
                {user.status === 'inactive' && (
                  <span className="rounded-full bg-error-light px-2.5 py-1 font-medium text-error-dark">
                    {t('inactiveSingle')}
                  </span>
                )}
                <span className="ml-auto text-neutral-600">
                  {format.dateTime(new Date(user.createdAt), { dateStyle: 'medium' })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination pagination={pagination} itemLabel={t('items')} />
    </div>
  );
}
