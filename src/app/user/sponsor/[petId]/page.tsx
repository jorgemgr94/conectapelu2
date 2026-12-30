import { HandHeart } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { SponsorshipForm } from '@/components/sponsorships/sponsorship-form';
import { NoChargeNotice } from '@/components/sponsorships/sponsorship-status';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { requirePageActor } from '@/server/page-access';
import { getPublicPet } from '@/server/queries/public-pets';
import { isSponsoring } from '@/server/queries/sponsorships';

export default async function SponsorPage({ params }: { params: Promise<{ petId: string }> }) {
  const { petId } = await params;
  await requirePageActor(`/user/sponsor/${petId}`);
  const [t, pet, sponsoring] = await Promise.all([
    getTranslations('Sponsorship'),
    getPublicPet(petId),
    isSponsoring(petId),
  ]);
  if (!pet) {
    if (sponsoring) redirect('/user/sponsorships');
    notFound();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title={t('title', { name: pet.name })}
        subtitle={pet.organizationName}
        back={{ href: `/pets/${pet.id}`, label: t('backToPet') }}
      />
      {sponsoring ? (
        <EmptyState icon={<HandHeart />} title={t('alreadySponsoring')}>
          <Button asChild>
            <Link href="/user/sponsorships">{t('viewAll')}</Link>
          </Button>
        </EmptyState>
      ) : (
        <div className="space-y-6 rounded-xl border bg-white p-5 sm:p-6">
          <NoChargeNotice>{t('noCharge', { organization: pet.organizationName })}</NoChargeNotice>
          <SponsorshipForm petId={pet.id} />
        </div>
      )}
    </div>
  );
}
