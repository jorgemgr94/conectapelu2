import { CalendarCheck, ClipboardList, Heart, PawPrint, Users } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PendingNotice } from '@/components/organizations/pending-notice';
import { PetPhoto } from '@/components/pets/pet-photo';
import { PetStatusBadge } from '@/components/pets/pet-status-badge';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/ui/stat-card';
import { hasRole } from '@/lib/organization-roles';
import { petLabels } from '@/lib/pet-labels';
import { requireOrganizationPage } from '@/server/organization-access';
import { countOrganizationRequests } from '@/server/queries/adoption-requests';
import { countOrganizationMembers } from '@/server/queries/members';
import { countOrganizationPets, listOrganizationPets } from '@/server/queries/organization-pets';

export default async function OrgDashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { organization, role } = await requireOrganizationPage(slug);
  const [common, t, pets, members, recent, requests] = await Promise.all([
    getTranslations('Common'),
    getTranslations('OrgDashboard'),
    countOrganizationPets(slug),
    countOrganizationMembers(slug),
    listOrganizationPets(slug, { limit: 6 }),
    // Members do not work with requests, because they hold contact data.
    hasRole(role, 'reviewer') ? countOrganizationRequests(slug) : null,
  ]);
  const labels = petLabels(common);
  const petsUrl = `/org/${organization.slug}/pets`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{organization.name}</h1>
        <p className="text-sm text-neutral-600">{t('subtitle')}</p>
      </div>

      <PendingNotice status={organization.status} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <StatCard label={t('totalPets')} value={pets.all} icon={<PawPrint />} href={petsUrl} />
        {requests && (
          <StatCard
            label={t('newRequests')}
            value={requests.byStatus.submitted ?? 0}
            icon={<ClipboardList />}
            href={`/org/${organization.slug}/requests?status=submitted`}
          />
        )}
        <StatCard
          label={t('available')}
          value={pets.byStatus.active ?? 0}
          icon={<Heart />}
          href={`${petsUrl}?status=active`}
        />
        <StatCard
          label={t('reserved')}
          value={pets.byStatus.reserved ?? 0}
          icon={<CalendarCheck />}
          href={`${petsUrl}?status=reserved`}
        />
        <StatCard
          label={t('members')}
          value={members}
          icon={<Users />}
          href={`/org/${organization.slug}/members`}
        />
      </div>

      <section className="rounded-xl border bg-white">
        <div className="flex items-center justify-between border-b border-neutral-100 p-5">
          <h2 className="text-lg font-semibold text-neutral-900">{t('recentPets')}</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href={petsUrl}>{t('viewAll')}</Link>
          </Button>
        </div>
        {recent.data.length === 0 ? (
          <p className="p-8 text-center text-sm text-neutral-600">
            {t(pets.archived > 0 ? 'allArchived' : 'noPets')}
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {recent.data.map((pet) => (
              <li key={pet.id} className="flex items-center gap-4 p-4">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                  <PetPhoto src={pet.image} alt="" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`${petsUrl}/${pet.id}`}
                    className="block truncate font-semibold text-neutral-900 hover:underline"
                  >
                    {pet.name}
                  </Link>
                  <p className="truncate text-sm text-neutral-600">
                    {labels.species(pet.species)} · {labels.breed(pet.breed)}
                  </p>
                </div>
                <PetStatusBadge status={pet.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
