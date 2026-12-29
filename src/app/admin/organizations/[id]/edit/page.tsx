import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { OrganizationForm } from '@/components/organizations/organization-form';
import { PageHeader } from '@/components/ui/page-header';
import { requireAdminPage } from '@/server/page-access';
import { getOrganization } from '@/server/queries/organizations';

export default async function EditOrganizationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const t = await getTranslations('Organizations');
  const { id } = await params;
  const organization = await getOrganization(id);

  if (!organization) {
    notFound();
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={t('edit')}
        subtitle={t('editSubtitle', { name: organization.name })}
        back={{ href: `/admin/organizations/${organization.id}`, label: t('backToDetail') }}
      />
      <div className="rounded-xl border bg-white p-5 sm:p-6">
        <OrganizationForm organization={organization} />
      </div>
    </div>
  );
}
