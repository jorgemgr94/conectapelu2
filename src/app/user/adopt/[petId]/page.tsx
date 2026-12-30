import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AdoptionRequestForm } from '@/components/adoptions/adoption-request-form';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { requirePageActor } from '@/server/page-access';
import { hasOpenRequest } from '@/server/queries/adoption-requests';
import { getPublicPet } from '@/server/queries/public-pets';

export default async function AdoptPage({ params }: { params: Promise<{ petId: string }> }) {
  const { petId } = await params;
  const actor = await requirePageActor(`/user/adopt/${petId}`);
  const [t, pet, alreadyRequested] = await Promise.all([
    getTranslations('AdoptionRequest'),
    getPublicPet(petId),
    hasOpenRequest(petId),
  ]);
  if (!pet) {
    // An approved request reserves the pet, so its own applicant could not open this page.
    if (alreadyRequested) redirect('/user/requests');
    notFound();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title={t('title', { name: pet.name })}
        subtitle={pet.organizationName}
        back={{ href: `/pets/${pet.id}`, label: t('backToPet') }}
      />
      {alreadyRequested ? (
        <EmptyState icon={<ClipboardList />} title={t('alreadyRequested')}>
          <Button asChild>
            <Link href="/user/requests">{t('viewRequests')}</Link>
          </Button>
        </EmptyState>
      ) : (
        <div className="rounded-xl border bg-white p-5 sm:p-6">
          <p className="mb-6 text-sm text-neutral-600">
            {t('intro', { organization: pet.organizationName })}
          </p>
          <AdoptionRequestForm petId={pet.id} petName={pet.name} phone={actor.phone ?? ''} />
        </div>
      )}
    </div>
  );
}
