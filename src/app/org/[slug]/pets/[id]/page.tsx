import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { PendingNotice } from '@/components/organizations/pending-notice';
import { PetPhoto } from '@/components/pets/pet-photo';
import { PetStatusActions } from '@/components/pets/pet-status-actions';
import { PetStatusBadge } from '@/components/pets/pet-status-badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { hasRole } from '@/lib/organization-roles';
import { petLabels } from '@/lib/pet-labels';
import { nextPetStatuses } from '@/lib/pet-status';
import { requireOrganizationPage } from '@/server/organization-access';
import { getOrganizationPet } from '@/server/queries/organization-pets';

export default async function OrgPetPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const { actor, organization, role } = await requireOrganizationPage(slug);
  const [common, t, format, pet] = await Promise.all([
    getTranslations('Common'),
    getTranslations('PetForm'),
    getFormatter(),
    getOrganizationPet(slug, id),
  ]);
  if (!pet) notFound();

  const labels = petLabels(common);
  const facts: [string, string][] = [
    [t('species'), labels.species(pet.species)],
    [t('breed'), labels.breed(pet.breed)],
    [t('age'), labels.age(pet.birthDate)],
    [t('sex'), labels.sex(pet.sex)],
    [t('size'), labels.size(pet.size)],
    [t('color'), pet.color ?? '—'],
    [t('temperament'), pet.temperament ?? '—'],
    [t('city'), labels.city(pet.cityName)],
    [t('origin'), t(pet.origin)],
    [t('updatedAt'), format.dateTime(new Date(pet.updatedAt), { dateStyle: 'medium' })],
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={pet.name} back={{ href: `/org/${slug}/pets`, label: t('backToList') }}>
        <PetStatusBadge status={pet.status} />
        {hasRole(role, 'reviewer') && (
          <Button asChild variant="outline">
            <Link href={`/org/${slug}/pets/${pet.id}/edit`}>
              <Pencil /> {common('edit')}
            </Link>
          </Button>
        )}
      </PageHeader>

      <PendingNotice status={organization.status} />

      {hasRole(role, 'reviewer') && (
        <PetStatusActions
          slug={slug}
          pet={{ id: pet.id, name: pet.name, archived: pet.archivedAt !== null }}
          next={nextPetStatuses(pet.status, { isAppAdmin: actor.role === 'app_admin' })}
          canArchive={hasRole(role, 'org_admin') && pet.status !== 'reserved'}
        />
      )}

      <div className="grid gap-6 md:grid-cols-[2fr_3fr]">
        <div className="relative aspect-square overflow-hidden rounded-xl border">
          <PetPhoto src={pet.image} alt={pet.name} />
        </div>
        <div className="space-y-6 rounded-xl border bg-white p-6">
          <dl className="grid grid-cols-2 gap-4">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-neutral-600">{label}</dt>
                <dd className="font-medium text-neutral-900">{value}</dd>
              </div>
            ))}
          </dl>
          {pet.description && (
            <p className="whitespace-pre-line border-t border-neutral-100 pt-6 text-neutral-700">
              {pet.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
