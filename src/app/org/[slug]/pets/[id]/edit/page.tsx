import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PetForm } from '@/components/pets/pet-form';
import { PageHeader } from '@/components/ui/page-header';
import { requireOrganizationPage } from '@/server/organization-access';
import { listCities } from '@/server/queries/cities';
import { getOrganizationPet } from '@/server/queries/organization-pets';

export default async function EditPetPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  await requireOrganizationPage(slug, 'reviewer');
  const [t, cities, pet] = await Promise.all([
    getTranslations('PetForm'),
    listCities(),
    getOrganizationPet(slug, id),
  ]);
  if (!pet) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={t('editTitle', { name: pet.name })}
        back={{ href: `/org/${slug}/pets/${pet.id}`, label: t('backToPet') }}
      />
      <div className="rounded-2xl border border-neutral-200/50 bg-white p-6">
        <PetForm slug={slug} pet={pet} cities={cities} />
      </div>
    </div>
  );
}
