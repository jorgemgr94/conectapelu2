import { getTranslations } from 'next-intl/server';
import { PetForm } from '@/components/pets/pet-form';
import { PageHeader } from '@/components/ui/page-header';
import { requireOrganizationPage } from '@/server/organization-access';
import { listCities } from '@/server/queries/cities';

export default async function NewPetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireOrganizationPage(slug, 'reviewer');
  const [t, cities] = await Promise.all([getTranslations('PetForm'), listCities()]);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={t('createTitle')}
        subtitle={t('createHelp')}
        back={{ href: `/org/${slug}/pets`, label: t('backToList') }}
      />
      <div className="rounded-2xl border border-neutral-200/50 bg-white p-6">
        <PetForm slug={slug} cities={cities} />
      </div>
    </div>
  );
}
