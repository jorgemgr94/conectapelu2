import { Building2, Clock, PawPrint, Users } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { OrganizationStatusBadge } from '@/components/organizations/status-badge';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/ui/stat-card';
import { requireAdminPage } from '@/server/page-access';
import { countOrganizationsByStatus, listOrganizations } from '@/server/queries/organizations';
import { countPublicPets } from '@/server/queries/public-pets';
import { countUsers } from '@/server/queries/users';

export default async function AdminDashboardPage() {
  const actor = await requireAdminPage();
  const [t, format, organizations, users, pets, recent] = await Promise.all([
    getTranslations('AdminDashboard'),
    getFormatter(),
    countOrganizationsByStatus(),
    countUsers(),
    countPublicPets(),
    listOrganizations({ limit: 5 }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">
          {t('welcome', { name: actor.firstName })}
        </h1>
        <p className="text-sm text-neutral-600">{t('subtitle')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('pendingApprovals')}
          value={organizations.pending}
          icon={<Clock />}
          href="/admin/organizations?status=pending"
        />
        <StatCard
          label={t('activeOrganizations')}
          value={organizations.active}
          icon={<Building2 />}
          href="/admin/organizations?status=active"
        />
        <StatCard
          label={t('activeUsers')}
          value={users.active}
          icon={<Users />}
          href="/admin/users?status=active"
        />
        <StatCard label={t('publicPets')} value={pets} icon={<PawPrint />} href="/pets" />
      </div>

      <section className="rounded-2xl border border-neutral-200/50 bg-white">
        <div className="flex items-center justify-between border-b border-neutral-100 p-5">
          <h2 className="text-lg font-semibold text-neutral-900">{t('recentOrganizations')}</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/organizations">{t('viewAll')}</Link>
          </Button>
        </div>
        {recent.data.length === 0 ? (
          <p className="p-8 text-center text-sm text-neutral-600">{t('noOrganizations')}</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {recent.data.map((organization) => (
              <li key={organization.id} className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/organizations/${organization.id}`}
                    className="block truncate font-semibold text-neutral-900 hover:underline"
                  >
                    {organization.name}
                  </Link>
                  <p className="text-sm text-neutral-600">
                    {t('membersCount', { count: organization.members })} ·{' '}
                    {t('petsCount', { count: organization.pets })} ·{' '}
                    {format.dateTime(new Date(organization.createdAt), { dateStyle: 'medium' })}
                  </p>
                </div>
                <OrganizationStatusBadge status={organization.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
