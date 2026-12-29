import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { reviewAdoptionRequest } from '@/app/actions/adoption-requests';
import { RequestStatusBadge } from '@/components/adoptions/request-status-badge';
import { PetStatusBadge } from '@/components/pets/pet-status-badge';
import { ActionButton } from '@/components/ui/action-button';
import { PageHeader } from '@/components/ui/page-header';
import { nextRequestStatuses } from '@/lib/adoption-requests';
import { requireOrganizationPage } from '@/server/organization-access';
import { getOrganizationRequest } from '@/server/queries/adoption-requests';

export default async function OrgRequestPage({
  params,
}: {
  params: Promise<{ slug: string; requestId: string }>;
}) {
  const { slug, requestId } = await params;
  await requireOrganizationPage(slug, 'reviewer');
  const [t, formT, format, found] = await Promise.all([
    getTranslations('OrgRequests'),
    getTranslations('AdoptionRequest'),
    getFormatter(),
    getOrganizationRequest(slug, requestId),
  ]);
  if (!found) notFound();
  const { request, pet, applicant } = found;
  const person = `${applicant.firstName} ${applicant.lastName}`;

  const details = [
    { label: t('email'), value: <a href={`mailto:${applicant.email}`}>{applicant.email}</a> },
    {
      label: formT('phone'),
      value: <a href={`tel:${request.phone.replace(/[^+\d]/g, '')}`}>{request.phone}</a>,
    },
    { label: t('home'), value: formT(`homes.${request.home}`) },
    { label: t('otherPets'), value: t(request.hasOtherPets ? 'yes' : 'no') },
    {
      label: t('sentOn'),
      value: format.dateTime(new Date(request.createdAt), { dateStyle: 'long' }),
    },
  ];
  // Approving only makes sense while the pet is available, and the server refuses it otherwise.
  const next = nextRequestStatuses[request.status].filter(
    (status) => status !== 'approved' || pet.status === 'active',
  );

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={person}
        subtitle={t('wantsToAdopt', { pet: pet.name })}
        back={{ href: `/org/${slug}/requests`, label: t('back') }}
      >
        <RequestStatusBadge status={request.status} />
      </PageHeader>

      <div className="space-y-6 rounded-2xl border border-neutral-200/50 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href={`/org/${slug}/pets/${pet.id}`}
            className="font-semibold text-primary-brand hover:underline"
          >
            {pet.name}
          </Link>
          <PetStatusBadge status={pet.status} />
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-neutral-600">{label}</dt>
              <dd className="break-words font-medium text-neutral-900 [&_a]:text-primary-brand [&_a]:underline">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <div>
          <h2 className="text-sm text-neutral-600">{formT('message', { name: pet.name })}</h2>
          <p className="mt-1 whitespace-pre-wrap break-words text-neutral-900">{request.message}</p>
        </div>
      </div>

      {next.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {next.map((status) => (
            <ActionButton
              key={status}
              action={reviewAdoptionRequest.bind(null, slug, request.id, status)}
              label={t(`actions.${status}`)}
              success={t('saved')}
              variant={status === 'approved' || status === 'completed' ? 'default' : 'outline'}
              confirm={
                status === 'in_review'
                  ? undefined
                  : {
                      title: t(`confirm.${status}`, { person, pet: pet.name }),
                      description: t(`consequence.${status}`),
                    }
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
